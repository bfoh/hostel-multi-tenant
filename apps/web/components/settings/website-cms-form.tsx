'use client'

import { useState } from 'react'
import { Plus, Trash2, Check } from 'lucide-react'
import { Button, IconButton } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input, Textarea } from '@/components/ui/input'
import { Alert } from '@/components/ui/feedback'
import { FormSection } from '@/components/ui/form-layout'
import { filterChipClass } from '@/components/ui/filter-chip'
import { toast } from '@/components/ui/toaster'
import { SettingsCard } from './settings-card'

interface Faq { q: string; a: string }

interface CmsContent {
  hero_heading?:    string | null
  hero_subheading?: string | null
  about_text?:      string | null
  amenities?:       string[]
  gallery_urls?:    string[]
  faqs?:            Faq[]
}

interface Props {
  initial: CmsContent
  isHotel?: boolean
}

const COMMON_AMENITIES = [
  'WiFi', 'Air Conditioning', 'Running Water', 'Electricity / Generator',
  'Security', 'Parking', 'Canteen / Cafeteria', 'Study Room',
  'Laundry', 'CCTV', 'Common Room', 'Gym',
]

export function WebsiteCmsForm({ initial, isHotel }: Props) {
  const nounSingular = isHotel ? 'hotel' : 'hostel'
  const [heroHeading,    setHeroHeading]    = useState(initial.hero_heading    ?? '')
  const [heroSubheading, setHeroSubheading] = useState(initial.hero_subheading ?? '')
  const [aboutText,      setAboutText]      = useState(initial.about_text      ?? '')
  const [amenities,      setAmenities]      = useState<string[]>(initial.amenities   ?? [])
  const [galleryUrls,    setGalleryUrls]    = useState<string[]>(initial.gallery_urls ?? [''])
  const [faqs,           setFaqs]           = useState<Faq[]>(initial.faqs ?? [{ q: '', a: '' }])

  const [newAmenity, setNewAmenity] = useState('')
  const [saving,     setSaving]     = useState(false)
  const [saved,      setSaved]      = useState(false)
  // Which section's Save was pressed (display only)
  const [active,     setActive]     = useState<string | null>(null)
  const [error,      setError]      = useState('')

  function toggleAmenity(name: string) {
    setAmenities((prev) =>
      prev.includes(name) ? prev.filter((a) => a !== name) : [...prev, name],
    )
  }

  function addAmenity() {
    const val = newAmenity.trim()
    if (!val || amenities.includes(val)) return
    setAmenities((prev) => [...prev, val])
    setNewAmenity('')
  }

  async function save(section: Partial<CmsContent>) {
    setSaving(true)
    setSaved(false)
    setError('')
    try {
      const res = await fetch('/api/settings/website', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(section),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(JSON.stringify(data.error))
      setSaved(true)
      toast.success('Saved', 'Your booking page updates within 5 minutes.')
      setTimeout(() => setSaved(false), 2500)
    } catch (e: any) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  function saveBtn(key: string, section: Partial<CmsContent>) {
    const mine = active === key
    return (
      <Button
        type="button"
        onClick={() => { setActive(key); save(section) }}
        loading={saving && mine}
        disabled={saving && !mine}
        leadingIcon={saved && mine ? <Check /> : undefined}
      >
        {saved && mine ? 'Saved' : 'Save'}
      </Button>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      {error && <Alert tone="danger" title="We couldn’t save that">{error}</Alert>}

      <SettingsCard footer={saveBtn('hero', { hero_heading: heroHeading, hero_subheading: heroSubheading })}>
        <FormSection layout="split" title="Headline" description="The first thing guests read at the top of your booking page.">
          <Field label="Heading" help={`${120 - heroHeading.length} characters left`}>
            <Input
              value={heroHeading}
              onChange={(e) => setHeroHeading(e.target.value)}
              placeholder={isHotel ? "Ghana's most comfortable hotel stay" : "Ghana's most comfortable student hostel"}
              maxLength={120}
            />
          </Field>
          <Field label="Subheading" help="One or two sentences under the heading.">
            <Textarea
              rows={2}
              value={heroSubheading}
              onChange={(e) => setHeroSubheading(e.target.value)}
              placeholder="Modern rooms, fast WiFi, 24/7 security. Book online in minutes."
              maxLength={300}
            />
          </Field>
        </FormSection>
      </SettingsCard>

      <SettingsCard footer={saveBtn('about', { about_text: aboutText })}>
        <FormSection layout="split" title="About" description={`A few paragraphs about your ${nounSingular}.`}>
          <Field label="About text" help={`${2000 - aboutText.length} characters left`}>
            <Textarea
              rows={6}
              value={aboutText}
              onChange={(e) => setAboutText(e.target.value)}
              placeholder={isHotel
                ? 'Tell guests about your hotel: where it is, what it offers, its story…'
                : 'Tell students about your hostel: where it is, what it offers, its story…'}
              maxLength={2000}
            />
          </Field>
        </FormSection>
      </SettingsCard>

      <SettingsCard footer={saveBtn('amenities', { amenities })} hint={`${amenities.length} selected`}>
        <FormSection layout="split" title="Amenities" description="Shown as badges on your booking page.">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Common amenities">
            {COMMON_AMENITIES.map((a) => {
              const on = amenities.includes(a)
              return (
                <button key={a} type="button" aria-pressed={on} onClick={() => toggleAmenity(a)} className={filterChipClass(on)}>
                  {on && <Check className="size-3.5" aria-hidden="true" />}
                  {a}
                </button>
              )
            })}
          </div>

          <Field label="Add your own">
            <div className="flex gap-2">
              <Input
                value={newAmenity}
                onChange={(e) => setNewAmenity(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addAmenity() } }}
                placeholder="Rooftop terrace"
                maxLength={60}
              />
              <Button type="button" variant="secondary" leadingIcon={<Plus />} onClick={addAmenity}>Add</Button>
            </div>
          </Field>

          {amenities.filter((a) => !COMMON_AMENITIES.includes(a)).length > 0 && (
            <ul className="divide-y divide-border-muted overflow-hidden rounded-md border border-border">
              {amenities.filter((a) => !COMMON_AMENITIES.includes(a)).map((a) => (
                <li key={a} className="flex items-center justify-between gap-3 py-1 pl-3.5 pr-1 text-sm">
                  <span className="text-text-primary">{a}</span>
                  <IconButton label={`Remove ${a}`} icon={<Trash2 />} size="sm" onClick={() => setAmenities((prev) => prev.filter((x) => x !== a))} />
                </li>
              ))}
            </ul>
          )}
        </FormSection>
      </SettingsCard>

      <SettingsCard footer={saveBtn('gallery', { gallery_urls: galleryUrls.filter(Boolean) })} hint={`${galleryUrls.filter(Boolean).length} of 12 images`}>
        <FormSection layout="split" title="Gallery" description="Up to 12 images. Paste the web address of each photo.">
          <div className="flex flex-col gap-2">
            {galleryUrls.map((url, i) => (
              <div key={i} className="flex gap-2">
                <Input
                  aria-label={`Image ${i + 1} address`}
                  value={url}
                  onChange={(e) => {
                    const next = [...galleryUrls]
                    next[i] = e.target.value
                    setGalleryUrls(next)
                  }}
                  placeholder="https://example.com/image.jpg"
                />
                <IconButton label={`Remove image ${i + 1}`} icon={<Trash2 />} onClick={() => setGalleryUrls((prev) => prev.filter((_, j) => j !== i))} />
              </div>
            ))}
            {galleryUrls.length === 0 && <p className="text-[13px] text-text-secondary">No images yet.</p>}
          </div>
          {galleryUrls.length < 12 && (
            <div>
              <Button type="button" variant="secondary" size="sm" leadingIcon={<Plus />} onClick={() => setGalleryUrls((prev) => [...prev, ''])}>
                Add image
              </Button>
            </div>
          )}
        </FormSection>
      </SettingsCard>

      <SettingsCard footer={saveBtn('faqs', { faqs: faqs.filter((f) => f.q.trim() && f.a.trim()) })} hint="Questions without an answer aren’t saved.">
        <FormSection layout="split" title="Questions and answers" description="Common questions shown on your booking page. Up to 20.">
          <div className="flex flex-col gap-3">
            {faqs.map((faq, i) => (
              <div key={i} className="flex flex-col gap-3 rounded-md border border-border p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-medium text-text-secondary">Question {i + 1}</span>
                  <IconButton label={`Remove question ${i + 1}`} icon={<Trash2 />} size="sm" onClick={() => setFaqs((prev) => prev.filter((_, j) => j !== i))} />
                </div>
                <Field label="Question" hideLabel>
                  <Input
                    value={faq.q}
                    onChange={(e) => {
                      const next = [...faqs]
                      next[i] = { ...next[i], q: e.target.value }
                      setFaqs(next)
                    }}
                    placeholder="Is breakfast included?"
                    maxLength={300}
                  />
                </Field>
                <Field label="Answer" hideLabel>
                  <Textarea
                    rows={2}
                    value={faq.a}
                    onChange={(e) => {
                      const next = [...faqs]
                      next[i] = { ...next[i], a: e.target.value }
                      setFaqs(next)
                    }}
                    placeholder="Answer"
                    maxLength={1000}
                  />
                </Field>
              </div>
            ))}
          </div>
          {faqs.length < 20 && (
            <div>
              <Button type="button" variant="secondary" size="sm" leadingIcon={<Plus />} onClick={() => setFaqs((prev) => [...prev, { q: '', a: '' }])}>
                Add question
              </Button>
            </div>
          )}
        </FormSection>
      </SettingsCard>
    </div>
  )
}
