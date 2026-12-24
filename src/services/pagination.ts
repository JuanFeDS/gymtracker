const PAGE_SIZE = 1000;

type Page<T> = { data: T[] | null; error: { message: string } | null };

// La API entrega como mucho 1000 filas por petición: sin paginar, las que sobran se pierden en silencio.
export async function fetchAllRows<T>(page: (from: number, to: number) => PromiseLike<Page<T>>): Promise<Page<T>> {
    const rows: T[] = [];
    for (let from = 0; ; from += PAGE_SIZE) {
        const { data, error } = await page(from, from + PAGE_SIZE - 1);
        if (error) return { data: null, error };
        rows.push(...(data ?? []));
        if ((data?.length ?? 0) < PAGE_SIZE) return { data: rows, error: null };
    }
}
