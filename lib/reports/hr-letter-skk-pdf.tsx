import { Document, Image, Page, StyleSheet, Text, View } from "@react-pdf/renderer"

import type { SkkPrintData } from "@/lib/hr-letter-print"
import { PDF_DOCUMENT_SIGNATURE } from "@/lib/app-signature"

// PDF Surat Keterangan Kerja (docs/prd-hr-administration.md bagian 4).
// Teks baku disepakati 22 Desember 2026; varian bahasa Inggris untuk visa.

const styles = StyleSheet.create({
  page: { paddingTop: 32, paddingHorizontal: 56, paddingBottom: 56, fontSize: 11, fontFamily: "Helvetica", color: "#111" },
  letterhead: { width: "100%", marginBottom: 14 },
  title: { fontSize: 13, fontFamily: "Helvetica-Bold", textAlign: "center", textDecoration: "underline", letterSpacing: 0.5 },
  number: { fontSize: 10.5, textAlign: "center", marginTop: 3 },
  paragraph: { marginTop: 10, textAlign: "justify", lineHeight: "15pt" },
  table: { marginTop: 6, marginLeft: 24 },
  row: { flexDirection: "row", marginBottom: 2.5 },
  label: { width: 140 },
  colon: { width: 12 },
  value: { flex: 1 },
  bold: { fontFamily: "Helvetica-Bold" },
  salaryWords: { marginLeft: 24, marginTop: 2, fontFamily: "Helvetica-Oblique", fontSize: 10 },
  signArea: { marginTop: 24, flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end" },
  qrBox: { width: 200, flexDirection: "row", alignItems: "center", gap: 8 },
  qrImage: { width: 64, height: 64 },
  qrText: { flex: 1, fontSize: 7.5, color: "#555", lineHeight: 1.35 },
  signBox: { width: 210 },
  signSpace: { height: 62, justifyContent: "center" },
  signImage: { maxHeight: 58, maxWidth: 160, objectFit: "contain" },
  signNote: { fontSize: 8, color: "#888" },
  signName: { fontFamily: "Helvetica-Bold", textDecoration: "underline" },
  watermark: {
    position: "absolute",
    top: 360,
    left: 0,
    right: 0,
    textAlign: "center",
    fontSize: 80,
    fontFamily: "Helvetica-Bold",
    color: "#c00000",
    opacity: 0.1,
    transform: "rotate(-30deg)",
  },
  footer: {
    position: "absolute",
    bottom: 24,
    left: 56,
    right: 56,
    borderTopWidth: 0.5,
    borderTopColor: "#bbb",
    paddingTop: 5,
    fontSize: 7.5,
    color: "#777",
    textAlign: "center",
  },
})

const ID_WORDS = ["nol", "satu", "dua", "tiga", "empat", "lima", "enam", "tujuh", "delapan", "sembilan", "sepuluh", "sebelas", "dua belas"]
const EN_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"]

function Rows({ rows }: { rows: [string, string][] }) {
  return (
    <View style={styles.table}>
      {rows.map(([label, value]) => (
        <View key={label} style={styles.row}>
          <Text style={styles.label}>{label}</Text>
          <Text style={styles.colon}>:</Text>
          <Text style={styles.value}>{value}</Text>
        </View>
      ))}
    </View>
  )
}

export function SkkPdf({ data, qrCodeDataUrl }: { data: SkkPrintData; qrCodeDataUrl?: string | null }) {
  const en = data.language === "EN"
  const months = data.validityMonths
  const monthsWords = (en ? EN_WORDS : ID_WORDS)[months]
  const monthsText = en
    ? `${months}${monthsWords ? ` (${monthsWords})` : ""} month${months > 1 ? "s" : ""}`
    : `${months}${monthsWords ? ` (${monthsWords})` : ""} bulan`
  const numberText = data.letterNumber ?? (en ? "(assigned upon issuance)" : "(diisi saat terbit)")

  return (
    <Document {...PDF_DOCUMENT_SIGNATURE} title={en ? "Certificate of Employment" : "Surat Keterangan Kerja"}>
      <Page size="A4" style={styles.page}>
        {data.watermark ? (
          <Text style={styles.watermark} fixed>
            {data.watermark}
          </Text>
        ) : null}

        {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image, bukan <img> DOM */}
        {data.letterhead ? <Image src={data.letterhead} style={styles.letterhead} /> : null}

        <Text style={styles.title}>{en ? "CERTIFICATE OF EMPLOYMENT" : "SURAT KETERANGAN KERJA"}</Text>
        <Text style={styles.number}>
          {en ? "No." : "Nomor"}: {numberText}
        </Text>

        <Text style={styles.paragraph}>{en ? "The undersigned:" : "Yang bertanda tangan di bawah ini:"}</Text>
        <Rows rows={data.signerRows} />

        <Text style={styles.paragraph}>{en ? "hereby certifies that:" : "dengan ini menerangkan bahwa:"}</Text>
        <Rows rows={data.employeeRows} />

        <Text style={styles.paragraph}>
          {en
            ? "is an employee of Perumda BPR Bank Gresik and remains actively employed as of the date of this letter."
            : "adalah benar pegawai Perumda BPR Bank Gresik dan sampai dengan tanggal surat ini diterbitkan masih aktif bekerja."}
        </Text>

        {data.salary ? (
          <View wrap={false}>
            <Text style={styles.paragraph}>
              {en ? "The employee receives a gross monthly income of " : "Adapun penghasilan bruto yang bersangkutan setiap bulan sebesar "}
              <Text style={styles.bold}>{data.salary.amountLabel}</Text>
              {en ? "." : ""}
            </Text>
            {data.salary.words ? <Text style={styles.salaryWords}>(terbilang: {data.salary.words})</Text> : null}
          </View>
        ) : null}

        <Text style={styles.paragraph}>
          {en ? "This certificate is issued for the purpose of " : "Surat keterangan ini diberikan untuk keperluan "}
          <Text style={styles.bold}>{data.purpose}</Text>
          {en ? " and may not be used for any other purpose." : " dan tidak dapat digunakan untuk keperluan lain."}
        </Text>

        <Text style={styles.paragraph}>
          {en
            ? `This certificate is valid for ${monthsText} from the date of issue, until ${data.validUntilLabel}.`
            : `Surat keterangan ini berlaku selama ${monthsText} sejak tanggal diterbitkan, yaitu sampai dengan ${data.validUntilLabel}.`}
        </Text>

        <Text style={styles.paragraph}>
          {en
            ? "This certificate is made truthfully to be used as appropriate."
            : "Demikian surat keterangan ini dibuat dengan sebenarnya untuk dapat dipergunakan sebagaimana mestinya."}
        </Text>

        <View style={styles.signArea} wrap={false}>
          <View style={styles.qrBox}>
            {qrCodeDataUrl ? (
              <>
                {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image, bukan <img> DOM */}
                <Image src={qrCodeDataUrl} style={styles.qrImage} />
                <Text style={styles.qrText}>
                  {en
                    ? "Scan this QR code to verify the authenticity of this certificate."
                    : "Pindai kode QR ini untuk memeriksa keaslian surat keterangan."}
                </Text>
              </>
            ) : null}
          </View>
          <View style={styles.signBox}>
            <Text>Gresik, {data.dateLabel}</Text>
            <Text style={styles.bold}>Perumda BPR Bank Gresik</Text>
            <Text>{data.signerTitle},</Text>
            <View style={styles.signSpace}>
              {data.signature ? (
                // eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image, bukan <img> DOM
                <Image src={data.signature} style={styles.signImage} />
              ) : data.isFinal ? (
                <Text style={styles.signNote}>{en ? "Electronically signed" : "Ditandatangani secara elektronik"}</Text>
              ) : null}
            </View>
            <Text style={styles.signName}>{data.signerName}</Text>
          </View>
        </View>

        <Text style={styles.footer} fixed>
          {en
            ? "This document is issued electronically through HRIS Perumda BPR Bank Gresik. Its authenticity can be verified by scanning the QR code."
            : "Dokumen ini diterbitkan secara elektronik melalui HRIS Perumda BPR Bank Gresik. Keaslian dapat diperiksa dengan memindai kode QR."}
        </Text>
      </Page>
    </Document>
  )
}
