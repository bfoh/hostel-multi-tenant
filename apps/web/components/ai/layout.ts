/**
 * Phones: a chat page's header + chat fill exactly the space between the
 * top bar and the tab bar, so the message box is always visible above the
 * tab bar and the safe area. The page's own padding (top 20–24 px, bottom
 * 24 px) is taken off too. Server-safe (no 'use client').
 */
export const PHONE_FULL_HEIGHT =
  'max-lg:h-[calc(100dvh-var(--header-h)-var(--tabbar-h)-env(safe-area-inset-bottom)-3rem)] max-lg:min-h-[26rem]'
