'use client'

import * as React from 'react'
import * as Menu from '@radix-ui/react-dropdown-menu'
import { Check, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * DropdownMenu — actions behind a button (row actions, "More", user menu).
 *
 *   <DropdownMenu>
 *     <DropdownMenuTrigger asChild><IconButton label="Row actions" icon={<MoreHorizontal/>} /></DropdownMenuTrigger>
 *     <DropdownMenuContent align="end">
 *       <DropdownMenuItem icon={<Pencil/>} onSelect={edit}>Edit</DropdownMenuItem>
 *       <DropdownMenuItem asChild><Link href="…">Open</Link></DropdownMenuItem>
 *       <DropdownMenuSeparator />
 *       <DropdownMenuItem tone="danger" icon={<Trash2/>} onSelect={remove}>Delete</DropdownMenuItem>
 *     </DropdownMenuContent>
 *   </DropdownMenu>
 */
export const DropdownMenu = Menu.Root
export const DropdownMenuTrigger = Menu.Trigger
export const DropdownMenuGroup = Menu.Group
export const DropdownMenuSub = Menu.Sub
export const DropdownMenuRadioGroup = Menu.RadioGroup

const panel = cn(
  'z-50 min-w-[12rem] overflow-hidden rounded-lg border border-border bg-surface p-1 text-text-primary shadow-md',
  'data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-[0.98] data-[state=closed]:animate-out data-[state=closed]:fade-out-0',
)
const item = cn(
  'relative flex min-h-11 cursor-default select-none items-center gap-2.5 rounded-md px-2.5 text-sm outline-none transition-colors md:min-h-8',
  'data-[highlighted]:bg-surface-sunken data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
  '[&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-text-tertiary',
)

export const DropdownMenuContent = React.forwardRef<
  React.ElementRef<typeof Menu.Content>,
  React.ComponentPropsWithoutRef<typeof Menu.Content>
>(({ className, sideOffset = 4, ...props }, ref) => (
  <Menu.Portal>
    <Menu.Content ref={ref} sideOffset={sideOffset} collisionPadding={8} className={cn(panel, className)} {...props} />
  </Menu.Portal>
))
DropdownMenuContent.displayName = 'DropdownMenuContent'

export const DropdownMenuItem = React.forwardRef<
  React.ElementRef<typeof Menu.Item>,
  React.ComponentPropsWithoutRef<typeof Menu.Item> & { icon?: React.ReactNode; tone?: 'default' | 'danger'; shortcut?: string }
>(({ className, icon, tone, shortcut, children, asChild, ...props }, ref) => (
  <Menu.Item
    ref={ref}
    asChild={asChild}
    className={cn(item, tone === 'danger' && 'text-danger data-[highlighted]:bg-danger-subtle [&_svg]:text-danger', className)}
    {...props}
  >
    {asChild ? (
      children
    ) : (
      <>
        {icon}
        <span className="flex-1 truncate">{children}</span>
        {shortcut && <span className="text-xs text-text-tertiary">{shortcut}</span>}
      </>
    )}
  </Menu.Item>
))
DropdownMenuItem.displayName = 'DropdownMenuItem'

export const DropdownMenuCheckboxItem = React.forwardRef<
  React.ElementRef<typeof Menu.CheckboxItem>,
  React.ComponentPropsWithoutRef<typeof Menu.CheckboxItem>
>(({ className, children, ...props }, ref) => (
  <Menu.CheckboxItem ref={ref} className={cn(item, 'pl-8', className)} {...props}>
    <span className="absolute left-2.5 flex size-4 items-center justify-center">
      <Menu.ItemIndicator>
        <Check className="!text-brand-text" aria-hidden="true" />
      </Menu.ItemIndicator>
    </span>
    {children}
  </Menu.CheckboxItem>
))
DropdownMenuCheckboxItem.displayName = 'DropdownMenuCheckboxItem'

export const DropdownMenuRadioItem = React.forwardRef<
  React.ElementRef<typeof Menu.RadioItem>,
  React.ComponentPropsWithoutRef<typeof Menu.RadioItem>
>(({ className, children, ...props }, ref) => (
  <Menu.RadioItem ref={ref} className={cn(item, 'pl-8', className)} {...props}>
    <span className="absolute left-2.5 flex size-4 items-center justify-center">
      <Menu.ItemIndicator>
        <Check className="!text-brand-text" aria-hidden="true" />
      </Menu.ItemIndicator>
    </span>
    {children}
  </Menu.RadioItem>
))
DropdownMenuRadioItem.displayName = 'DropdownMenuRadioItem'

export function DropdownMenuLabel({ className, ...props }: React.ComponentPropsWithoutRef<typeof Menu.Label>) {
  return <Menu.Label className={cn('px-2.5 pb-1 pt-2 text-xs font-medium text-text-tertiary', className)} {...props} />
}

export function DropdownMenuSeparator({ className, ...props }: React.ComponentPropsWithoutRef<typeof Menu.Separator>) {
  return <Menu.Separator className={cn('-mx-1 my-1 h-px bg-border-muted', className)} {...props} />
}

export const DropdownMenuSubTrigger = React.forwardRef<
  React.ElementRef<typeof Menu.SubTrigger>,
  React.ComponentPropsWithoutRef<typeof Menu.SubTrigger> & { icon?: React.ReactNode }
>(({ className, icon, children, ...props }, ref) => (
  <Menu.SubTrigger ref={ref} className={cn(item, 'data-[state=open]:bg-surface-sunken', className)} {...props}>
    {icon}
    <span className="flex-1">{children}</span>
    <ChevronRight aria-hidden="true" />
  </Menu.SubTrigger>
))
DropdownMenuSubTrigger.displayName = 'DropdownMenuSubTrigger'

export const DropdownMenuSubContent = React.forwardRef<
  React.ElementRef<typeof Menu.SubContent>,
  React.ComponentPropsWithoutRef<typeof Menu.SubContent>
>(({ className, ...props }, ref) => (
  <Menu.Portal>
    <Menu.SubContent ref={ref} className={cn(panel, className)} {...props} />
  </Menu.Portal>
))
DropdownMenuSubContent.displayName = 'DropdownMenuSubContent'
