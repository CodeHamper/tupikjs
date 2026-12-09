/** Loading state of the invoice table: placeholder rows with aria-busy on the region, no text to announce. */
export function TableSkeleton({ columns, rows = 5 }: { readonly columns: number; readonly rows?: number }) {
  return (
    <tbody aria-busy="true">
      {Array.from({ length: rows }, (_, row) => (
        <tr key={row}>
          {Array.from({ length: columns }, (_cell, cell) => (
            <td key={cell}>
              <span class={cell === 1 ? 'skeleton skeleton-text w-full' : 'skeleton skeleton-text'} />
            </td>
          ))}
        </tr>
      ))}
    </tbody>
  );
}
