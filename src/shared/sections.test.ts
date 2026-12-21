import { describe, expect, it } from 'vitest'
import { DEFAULT_SECTION, SECTIONS, isSectionId, sectionFromHash } from './sections'

describe('sections', () => {
  it('có đủ 6 mục, id không trùng', () => {
    expect(SECTIONS).toHaveLength(6)
    expect(new Set(SECTIONS.map((s) => s.id)).size).toBe(6)
  })

  it('nhận id hợp lệ, từ chối id lạ', () => {
    expect(isSectionId('kich-ban')).toBe(true)
    expect(isSectionId('code')).toBe(true)
    expect(isSectionId('khac')).toBe(false)
    expect(isSectionId(3)).toBe(false)
  })

  it('đọc mục từ địa chỉ', () => {
    expect(sectionFromHash('#cai-dat')).toBe('cai-dat')
    expect(sectionFromHash('#/thu-vien')).toBe('thu-vien')
    expect(sectionFromHash('')).toBe(DEFAULT_SECTION)
    expect(sectionFromHash('#lung-tung')).toBe(DEFAULT_SECTION)
  })
})
