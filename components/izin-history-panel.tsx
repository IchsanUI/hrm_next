"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { ChevronLeft, ChevronRight, Eye, Inbox, X } from "lucide-react"

import {
  IZIN_DETAIL_SEGMENT,
  izinStatusLabel,
  izinStatusVariant,
  type IzinHistoryRow,
} from "@/lib/izin-monitoring-constants"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

const PAGE_SIZE = 5

function dateValue(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

// Rentang bawaan: bulan berjalan (tanggal 1 s.d. akhir bulan).
function currentMonthRange() {
  const now = new Date()
  return {
    from: dateValue(new Date(now.getFullYear(), now.getMonth(), 1)),
    to: dateValue(new Date(now.getFullYear(), now.getMonth() + 1, 0)),
  }
}

// Riwayat pengajuan satu jenis izin, ditampilkan di samping form pengajuannya.
// Filter tanggal memakai tanggal PENGAJUAN; tabel dipaginasi supaya halaman
// tidak memanjang. Hapus pengajuan tetap lewat menu Riwayat Izin.
export function IzinHistoryPanel({ kindLabel, rows }: { kindLabel: string; rows: IzinHistoryRow[] }) {
  const [defaults] = useState(currentMonthRange)
  const [from, setFrom] = useState(defaults.from)
  const [to, setTo] = useState(defaults.to)
  const [page, setPage] = useState(1)

  const filtered = useMemo(
    () => rows.filter((r) => (!from || (r.createdAt ?? "") >= from) && (!to || (r.createdAt ?? "") <= to)),
    [rows, from, to]
  )
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const current = Math.min(page, pageCount)
  const visible = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)
  const isDefaultRange = from === defaults.from && to === defaults.to

  return (
    <Card>
      <CardHeader className="border-b">
        <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-3">
          <div className="grid w-full min-w-0 gap-1 sm:w-auto sm:flex-1">
            <CardTitle>Riwayat Pengajuan</CardTitle>
            <CardDescription>
              {rows.length === 0
                ? `${kindLabel} · belum ada pengajuan`
                : `${kindLabel} · ${filtered.length} dari ${rows.length}${isDefaultRange ? " bulan ini" : ""}`}
            </CardDescription>
          </div>
          {rows.length > 0 ? (
            <div className="flex shrink-0 items-end gap-1.5">
              <div className="grid gap-1">
                <Label htmlFor="riwayat-dari" className="sr-only">
                  Dari
                </Label>
                <Input
                  id="riwayat-dari"
                  type="date"
                  value={from}
                  max={to || undefined}
                  onChange={(e) => {
                    setFrom(e.target.value)
                    setPage(1)
                  }}
                  className="h-8 w-[8.25rem] px-2 text-xs"
                />
              </div>
              <span aria-hidden className="pb-1.5 text-muted-foreground">
                –
              </span>
              <div className="grid gap-1">
                <Label htmlFor="riwayat-sampai" className="sr-only">
                  Sampai
                </Label>
                <Input
                  id="riwayat-sampai"
                  type="date"
                  value={to}
                  min={from || undefined}
                  onChange={(e) => {
                    setTo(e.target.value)
                    setPage(1)
                  }}
                  className="h-8 w-[8.25rem] px-2 text-xs"
                />
              </div>
              {!isDefaultRange ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  title="Kembali ke bulan ini"
                  onClick={() => {
                    setFrom(defaults.from)
                    setTo(defaults.to)
                    setPage(1)
                  }}
                >
                  <X className="size-3.5" />
                  Bulan ini
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
      </CardHeader>
      <CardContent className="grid gap-4">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
            <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <Inbox className="size-5" />
            </span>
            <p className="text-sm font-medium">{rows.length === 0 ? "Belum ada pengajuan" : "Tidak ada pengajuan di rentang ini"}</p>
            <p className="max-w-xs text-xs text-muted-foreground">
              {rows.length === 0
                ? "Pengajuan yang Anda kirim beserta statusnya akan muncul di sini."
                : "Ubah rentang tanggal untuk melihat pengajuan di bulan lain."}
            </p>
          </div>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Pengajuan</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-0 text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((row) => (
                  <TableRow key={`${row.kind}-${row.id}`}>
                    <TableCell className="max-w-[14rem] whitespace-normal">
                      <p className="text-sm font-medium">{row.date}</p>
                      {row.lateSubmitted ? (
                        <Badge
                          variant="outline"
                          className="my-0.5 border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300"
                        >
                          Terlambat Diajukan
                        </Badge>
                      ) : null}
                      <p className="line-clamp-2 text-xs text-muted-foreground" title={row.summary}>
                        {row.summary}
                      </p>
                    </TableCell>
                    <TableCell className="whitespace-normal">
                      <Badge variant={izinStatusVariant(row.kind, row.status, row.pendingSecondaryStep)}>
                        {izinStatusLabel(row.kind, row.status, row.pendingSecondaryStep)}
                      </Badge>
                      <p className="mt-1 text-xs text-muted-foreground">{row.stepLabel}</p>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        nativeButton={false}
                        render={<Link href={`/pegawai/riwayat-izin/${IZIN_DETAIL_SEGMENT[row.kind]}${row.publicId}`} />}
                      >
                        <Eye className="size-3.5" />
                        Detail
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
              <span>
                {(current - 1) * PAGE_SIZE + 1}–{Math.min(current * PAGE_SIZE, filtered.length)} dari {filtered.length}
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  aria-label="Halaman sebelumnya"
                  disabled={current <= 1}
                  onClick={() => setPage(current - 1)}
                >
                  <ChevronLeft className="size-4" />
                </Button>
                <span className="px-1 tabular-nums">
                  Halaman {current} / {pageCount}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  aria-label="Halaman berikutnya"
                  disabled={current >= pageCount}
                  onClick={() => setPage(current + 1)}
                >
                  <ChevronRight className="size-4" />
                </Button>
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  )
}
