from mpi4py import MPI
import multiprocessing

def proses_lokal_dengan_shared_memory(data_lokal):
    pool = multiprocessing.Pool(processes=multiprocessing.cpu_count())
    hasil = pool.map(kuadratkan, data_lokal)
    pool.close()
    pool.join()
    return hasil

def kuadratkan(x):
    return x * x

if __name__ == '__main__':
    comm = MPI.COMM_WORLD
    rank = comm.Get_rank()

    if rank == 0:
        data_untuk_node = [10, 20, 30]
        comm.send(data_untuk_node, dest=1, tag=77)
    elif rank == 1:
        data_diterima = comm.recv(source=0, tag=77)
        hasil_akhir = proses_lokal_dengan_shared_memory(data_diterima)
        print(f"Node {rank} menyelesaikan komputasi hibrida: {hasil_akhir}")