'use client'

import * as React from 'react'
import { NativeSelect } from '@/components/ui/input'

/** A select inside a GET form that applies itself on change, like the other filters. */
export function AutoSubmitSelect(props: React.ComponentProps<typeof NativeSelect>) {
  return (
    <NativeSelect
      {...props}
      onChange={(e) => {
        props.onChange?.(e)
        e.currentTarget.form?.requestSubmit()
      }}
    />
  )
}
