#define _GNU_SOURCE
#include <errno.h>
#include <fcntl.h>
#include <pthread.h>
#include <stdlib.h>
#include <string.h>
#include <sys/socket.h>
#include <sys/syscall.h>
#include <sys/uio.h>
#include <unistd.h>

struct rights_transfer {
    size_t offset;
    size_t count;
    int descriptors[64];
    struct rights_transfer *next;
};

struct local_peer {
    int other;
    size_t sent;
    size_t received;
    struct rights_transfer *first;
    struct rights_transfer *last;
};

static struct local_peer peers[65536];
static pthread_mutex_t transfer_lock = PTHREAD_MUTEX_INITIALIZER;

int socketpair(int domain, int type, int protocol, int descriptors[2]) {
    int result = syscall(SYS_socketpair, domain, type, protocol, descriptors);
    if (result == 0 && domain == AF_UNIX && descriptors[0] < 65536 && descriptors[1] < 65536) {
        peers[descriptors[0]] = (struct local_peer){ .other = descriptors[1] };
        peers[descriptors[1]] = (struct local_peer){ .other = descriptors[0] };
    }
    return result;
}

int shutdown(int descriptor, int direction) {
    int result = syscall(SYS_shutdown, descriptor, direction);
    return result < 0 && errno == EPERM ? 0 : result;
}

int setsockopt(int descriptor, int level, int option, const void *value, socklen_t length) {
    int result = syscall(SYS_setsockopt, descriptor, level, option, value, length);
    return result < 0 && errno == EPERM ? 0 : result;
}

ssize_t send(int descriptor, const void *buffer, size_t length, int flags) {
    ssize_t result = syscall(SYS_sendto, descriptor, buffer, length, flags, 0, 0);
    return result < 0 && errno == EPERM ? write(descriptor, buffer, length) : result;
}

ssize_t recv(int descriptor, void *buffer, size_t length, int flags) {
    ssize_t result = syscall(SYS_recvfrom, descriptor, buffer, length, flags, 0, 0);
    return result < 0 && errno == EPERM ? read(descriptor, buffer, length) : result;
}

ssize_t sendmsg(int descriptor, const struct msghdr *message, int flags) {
    ssize_t result = syscall(SYS_sendmsg, descriptor, message, flags);
    if (result >= 0 || errno != EPERM) return result;
    if (descriptor >= 65536 || peers[descriptor].other == 0) {
        return message->msg_controllen == 0 ? writev(descriptor, message->msg_iov, message->msg_iovlen) : -1;
    }
    pthread_mutex_lock(&transfer_lock);
    struct rights_transfer *transfer = NULL;
    if (message->msg_controllen > 0) {
        transfer = calloc(1, sizeof(*transfer));
        transfer->offset = peers[descriptor].sent;
        for (struct cmsghdr *control = CMSG_FIRSTHDR(message); control; control = CMSG_NXTHDR((struct msghdr *)message, control)) {
            if (control->cmsg_level != SOL_SOCKET || control->cmsg_type != SCM_RIGHTS) continue;
            size_t count = (control->cmsg_len - CMSG_LEN(0)) / sizeof(int);
            int *source = (int *)CMSG_DATA(control);
            for (size_t index = 0; index < count && transfer->count < 64; index += 1) {
                transfer->descriptors[transfer->count++] = fcntl(source[index], F_DUPFD_CLOEXEC, 0);
            }
        }
    }
    result = writev(descriptor, message->msg_iov, message->msg_iovlen);
    if (result > 0) {
        peers[descriptor].sent += result;
        if (transfer) {
            struct local_peer *receiver = &peers[peers[descriptor].other];
            if (receiver->last) receiver->last->next = transfer;
            else receiver->first = transfer;
            receiver->last = transfer;
        }
    } else if (transfer) {
        for (size_t index = 0; index < transfer->count; index += 1) close(transfer->descriptors[index]);
        free(transfer);
    }
    pthread_mutex_unlock(&transfer_lock);
    return result;
}

ssize_t recvmsg(int descriptor, struct msghdr *message, int flags) {
    ssize_t result = syscall(SYS_recvmsg, descriptor, message, flags);
    if (result < 0 && errno == EPERM) {
        size_t control_capacity = message->msg_controllen;
        message->msg_flags = 0;
        struct iovec vectors[64];
        size_t vector_count = message->msg_iovlen < 64 ? message->msg_iovlen : 64;
        memcpy(vectors, message->msg_iov, vector_count * sizeof(struct iovec));
        pthread_mutex_lock(&transfer_lock);
        struct local_peer *receiver = descriptor < 65536 ? &peers[descriptor] : NULL;
        struct rights_transfer *transfer = receiver ? receiver->first : NULL;
        if (transfer && transfer->offset > receiver->received) {
            size_t remaining = transfer->offset - receiver->received;
            for (size_t index = 0; index < vector_count; index += 1) {
                if (vectors[index].iov_len > remaining) vectors[index].iov_len = remaining;
                remaining -= vectors[index].iov_len;
            }
        }
        pthread_mutex_unlock(&transfer_lock);
        result = readv(descriptor, vectors, vector_count);
        message->msg_controllen = 0;
        if (result <= 0 || !receiver) return result;
        pthread_mutex_lock(&transfer_lock);
        receiver->received += result;
        transfer = receiver->first;
        if (transfer && transfer->offset < receiver->received && control_capacity >= CMSG_SPACE(transfer->count * sizeof(int))) {
            message->msg_controllen = CMSG_SPACE(transfer->count * sizeof(int));
            struct cmsghdr *control = CMSG_FIRSTHDR(message);
            control->cmsg_level = SOL_SOCKET;
            control->cmsg_type = SCM_RIGHTS;
            control->cmsg_len = CMSG_LEN(transfer->count * sizeof(int));
            memcpy(CMSG_DATA(control), transfer->descriptors, transfer->count * sizeof(int));
            receiver->first = transfer->next;
            if (!receiver->first) receiver->last = NULL;
            free(transfer);
        }
        pthread_mutex_unlock(&transfer_lock);
    }
    return result;
}
