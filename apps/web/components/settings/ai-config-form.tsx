'use client'

import { useState } from 'react'
import { Field } from '@/components/ui/field'
import { Input, Textarea } from '@/components/ui/input'
import { SwitchField } from '@/components/ui/switch'
import { RadioGroup, RadioCard, Radio } from '@/components/ui/radio'
import { FormSection, FormFooter } from '@/components/ui/form-layout'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Avatar } from '@/components/ui/avatar'
import { Alert } from '@/components/ui/feedback'
import { toast } from '@/components/ui/toaster'

interface AiConfig {
  ai_enabled:      boolean
  agent_name:      string
  personality:     'professional' | 'friendly' | 'casual'
  language:        'en' | 'tw'
  custom_greeting: string | null
  tools_enabled: {
    check_availability: boolean
    get_pricing:        boolean
    search_faqs:        boolean
    escalate_to_human:  boolean
  }
}

const DEFAULT_CONFIG: AiConfig = {
  ai_enabled:      true,
  agent_name:      'Ama',
  personality:     'professional',
  language:        'en',
  custom_greeting: null,
  tools_enabled: {
    check_availability: true,
    get_pricing:        true,
    search_faqs:        true,
    escalate_to_human:  true,
  },
}

const PERSONALITIES = [
  { value: 'professional', label: 'Professional', desc: 'Formal, precise, business-like' },
  { value: 'friendly',     label: 'Friendly',     desc: 'Warm and approachable, still polite' },
  { value: 'casual',       label: 'Casual',       desc: 'Relaxed and conversational' },
]

const LANGUAGES = [
  { value: 'en', label: 'English' },
  { value: 'tw', label: 'Twi' },
]

const TOOLS: { key: keyof AiConfig['tools_enabled']; label: string; desc: string }[] = [
  { key: 'check_availability', label: 'Check availability', desc: 'Looks up which rooms are free for the guest’s dates.' },
  { key: 'get_pricing',        label: 'Quote prices',       desc: 'Tells guests what a room costs.' },
  { key: 'search_faqs',        label: 'Answer from your FAQs', desc: 'Reads your FAQ content to answer questions.' },
  { key: 'escalate_to_human',  label: 'Hand over to staff', desc: 'Passes tricky questions on to your team.' },
]

export function AiConfigForm({ initial, hostelName }: { initial: Partial<AiConfig>; hostelName: string }) {
  const [config, setConfig] = useState<AiConfig>({ ...DEFAULT_CONFIG, ...initial, tools_enabled: { ...DEFAULT_CONFIG.tools_enabled, ...(initial.tools_enabled ?? {}) } })
  const [saving, setSaving] = useState(false)
  const [error,  setError]  = useState('')

  function set<K extends keyof AiConfig>(key: K, value: AiConfig[K]) {
    setConfig((prev) => ({ ...prev, [key]: value }))
  }

  function setTool(key: keyof AiConfig['tools_enabled'], value: boolean) {
    setConfig((prev) => ({ ...prev, tools_enabled: { ...prev.tools_enabled, [key]: value } }))
  }

  async function save() {
    setSaving(true)
    setError('')
    try {
      const res = await fetch('/api/settings/ai', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(JSON.stringify(data.error))
      toast.success('AI assistant saved')
    } catch (e: any) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  const preview = config.custom_greeting?.trim()
    || `Hello! I'm ${config.agent_name}, the AI booking assistant for ${hostelName}. How can I help you today?`

  return (
    <div className="flex flex-col">
      {error && <Alert tone="danger" className="mb-4">{error}</Alert>}

      <Card>
        <CardContent>
          <FormSection layout="split" title="Status" description="Turn the assistant on or off on your booking page.">
            <SwitchField
              label="AI assistant"
              description={config.ai_enabled ? 'On: guests can chat with it on your booking page.' : 'Off: guests don’t see the chat.'}
              checked={config.ai_enabled}
              onCheckedChange={(v) => set('ai_enabled', v)}
            />
          </FormSection>

          <FormSection layout="split" title="Name and greeting" description="What guests see when the chat opens.">
            <Field label="Assistant name" help="The name guests see when chatting.">
              <Input
                value={config.agent_name}
                onChange={(e) => set('agent_name', e.target.value)}
                placeholder="Ama"
                maxLength={40}
              />
            </Field>
            <Field label="Greeting" optional help="Leave empty to use the standard greeting shown below.">
              <Textarea
                rows={3}
                value={config.custom_greeting ?? ''}
                onChange={(e) => set('custom_greeting', e.target.value || null)}
                maxLength={300}
              />
            </Field>
            <div className="rounded-md border border-border bg-surface-raised p-4">
              <p className="mb-3 text-[13px] font-medium text-text-secondary">Preview</p>
              <div className="flex items-start gap-2.5">
                <Avatar name={config.agent_name || "A"} size="md" />
                <div className="max-w-sm rounded-lg rounded-tl-sm border border-border bg-surface px-3 py-2 text-sm text-text-primary">
                  {preview}
                </div>
              </div>
            </div>
          </FormSection>

          <FormSection layout="split" title="Tone and language" description="How the assistant talks to guests.">
            <RadioGroup
              name="personality"
              legend="Personality"
              layout="cards"
              columns={3}
              value={config.personality}
              onValueChange={(v) => set('personality', v as AiConfig['personality'])}
            >
              {PERSONALITIES.map((p) => (
                <RadioCard key={p.value} value={p.value} label={p.label} description={p.desc} />
              ))}
            </RadioGroup>
            <RadioGroup
              name="language"
              legend="Language"
              layout="inline"
              value={config.language}
              onValueChange={(v) => set('language', v as AiConfig['language'])}
              help={config.language === 'tw' ? 'Twi replies are less polished than English and may vary in quality.' : undefined}
            >
              {LANGUAGES.map((l) => (
                <Radio key={l.value} value={l.value} label={l.label} />
              ))}
            </RadioGroup>
          </FormSection>

          <FormSection layout="split" title="What it can do" description="Choose what the assistant is allowed to do for guests.">
            <div className="flex flex-col divide-y divide-border-muted">
              {TOOLS.map((tool) => (
                <SwitchField
                  key={tool.key}
                  className="py-3 first:pt-0 last:pb-0"
                  label={tool.label}
                  description={tool.desc}
                  checked={config.tools_enabled[tool.key]}
                  onCheckedChange={(v) => setTool(tool.key, v)}
                />
              ))}
            </div>
          </FormSection>
        </CardContent>
      </Card>

      <FormFooter>
        <Button onClick={save} loading={saving}>Save changes</Button>
      </FormFooter>
    </div>
  )
}
