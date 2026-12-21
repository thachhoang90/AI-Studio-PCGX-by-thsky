import { AlignmentType, Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx'
import { scriptToBlocks, type TextRun as Run } from '../../../shared/script'

// Xuất kịch bản ra file Word (.docx), chạy ngay trong giao diện, dùng được cả bản web.

function runs(list: Run[]): TextRun[] {
  return list.map((r) => new TextRun({ text: r.text, bold: r.bold, italics: r.italic }))
}

export async function scriptToDocx(text: string): Promise<Uint8Array> {
  const children = scriptToBlocks(text).map((b) => {
    switch (b.type) {
      case 'title':
        return new Paragraph({ children: runs(b.runs), heading: HeadingLevel.TITLE, alignment: AlignmentType.CENTER, spacing: { after: 240 } })
      case 'heading':
        return new Paragraph({ children: runs(b.runs), heading: HeadingLevel.HEADING_1, spacing: { before: 240, after: 120 } })
      case 'subheading':
        return new Paragraph({ children: runs(b.runs), heading: HeadingLevel.HEADING_2, spacing: { before: 160, after: 80 } })
      case 'bullet':
        return new Paragraph({ children: runs(b.runs), bullet: { level: 0 }, spacing: { after: 60 } })
      case 'paragraph':
        return new Paragraph({ children: runs(b.runs), spacing: { after: 120 } })
    }
  })
  const doc = new Document({
    creator: 'AI Studio PCGX',
    styles: { default: { document: { run: { font: 'Arial', size: 24 } } } },
    sections: [{ children }]
  })
  const blob = await Packer.toBlob(doc)
  return new Uint8Array(await blob.arrayBuffer())
}
