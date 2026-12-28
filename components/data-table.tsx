"use client"

import { useState, type ReactNode } from "react"
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  useReactTable,
  type ColumnDef,
} from "@tanstack/react-table"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

// Dipakai lewat `columnDef.meta` — mis. bikin kolom checkbox tetap terlihat
// (sticky) di sisi kiri walau tabelnya lebar dan di-scroll horizontal,
// lihat components/izin-monitoring-table.tsx.
type ColumnMeta = { className?: string }

export function DataTable<TData>({
  columns,
  data,
  searchPlaceholder = "Cari...",
  emptyMessage = "Belum ada data.",
  pageSize = 10,
  toolbarEnd,
  renderMobileCard,
}: {
  columns: ColumnDef<TData, unknown>[]
  data: TData[]
  searchPlaceholder?: string
  emptyMessage?: string
  pageSize?: number
  // Konten tambahan (mis. filter tanggal) di ujung kanan baris pencarian.
  toolbarEnd?: ReactNode
  // Opsional: tampilan kartu untuk layar kecil (< md). Kalau diisi, tabel
  // disembunyikan di HP dan diganti daftar kartu ini — pencarian & paginasi
  // tetap sama — supaya tidak perlu geser ke samping.
  renderMobileCard?: (row: TData) => ReactNode
}) {
  const [globalFilter, setGlobalFilter] = useState("")

  const table = useReactTable({
    data,
    columns,
    state: { globalFilter },
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize } },
  })

  const rows = table.getRowModel().rows
  const filteredCount = table.getFilteredRowModel().rows.length
  const pageCount = table.getPageCount()

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Input
          placeholder={searchPlaceholder}
          value={globalFilter}
          onChange={(event) => table.setGlobalFilter(event.target.value)}
          className="w-full sm:max-w-sm"
        />
        {toolbarEnd}
      </div>

      {renderMobileCard ? (
        <div className="grid gap-2 md:hidden">
          {rows.length ? (
            rows.map((row) => <div key={row.id}>{renderMobileCard(row.original)}</div>)
          ) : (
            <p className="rounded-md border px-3 py-6 text-center text-sm text-muted-foreground">{emptyMessage}</p>
          )}
        </div>
      ) : null}

      <div className={renderMobileCard ? "hidden rounded-md border md:block" : "rounded-md border"}>
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHead
                    key={header.id}
                    className={(header.column.columnDef.meta as ColumnMeta | undefined)?.className}
                  >
                    {header.isPlaceholder
                      ? null
                      : flexRender(
                          header.column.columnDef.header,
                          header.getContext()
                        )}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {rows.length ? (
              rows.map((row) => (
                <TableRow key={row.id}>
                  {row.getVisibleCells().map((cell) => (
                    <TableCell
                      key={cell.id}
                      className={(cell.column.columnDef.meta as ColumnMeta | undefined)?.className}
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={columns.length} className="text-center">
                  {emptyMessage}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
        <span>
          {filteredCount} data
          {pageCount > 0
            ? ` — halaman ${table.getState().pagination.pageIndex + 1} dari ${pageCount}`
            : null}
        </span>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
          >
            Sebelumnya
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
          >
            Berikutnya
          </Button>
        </div>
      </div>
    </div>
  )
}
