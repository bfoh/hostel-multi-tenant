import type { Config } from 'tailwindcss'
import animatePlugin from 'tailwindcss-animate'

// Beddilo Design System — Tailwind configuration.
// Every colour reads a CSS variable from app/globals.css, written as
// `hsl(var(--x) / <alpha-value>)` so opacity modifiers (bg-brand/10) work.
// `brand` follows the property colour (contrast-guarded in app/layout.tsx);
// `bd` is the fixed Beddilo palette for public pages; `prop` is the
// property guest-page palette set by <PropertyTheme>.
// Spec: facelift notes/system.md §3 and DESIGN_SYSTEM.md.

const v = (name: string) => `hsl(var(--${name}) / <alpha-value>)`
const bd = (name: string) => `rgb(var(--bd-${name}) / <alpha-value>)`
const prop = (name: string) => `rgb(var(--prop${name ? `-${name}` : ''}) / <alpha-value>)`

const status = (name: string) => ({
  DEFAULT: v(`color-${name}`),
  solid: v(`color-${name}-solid`),
  subtle: v(`color-${name}-subtle`),
  border: v(`color-${name}-border`),
})

const config: Config = {
  // hover: only applies on devices that can hover, so a tapped row never stays highlighted on phones
  future: { hoverOnlyWhenSupported: true },
  darkMode: ['class'],
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './lib/**/*.{ts,tsx}',
    '../../packages/ui/src/**/*.{ts,tsx}',
  ],

  theme: {
    // Radius: 8 controls · 12 cards · 16 dialogs/sheets · full for badges,
    // chips, segmented thumbs and avatars. Public pages keep their pills
    // and 20–24 px cards (DESIGN.md §8).
    borderRadius: {
      none: '0px',
      xs: '2px',
      sm: '4px',
      DEFAULT: '8px',
      md: '8px',
      lg: '12px',
      xl: '16px',
      '2xl': '20px',
      '3xl': '24px',
      full: '9999px',
    },

    extend: {
      colors: {
        brand: {
          DEFAULT: v('color-brand'),
          hover: v('color-brand-hover'),
          active: v('color-brand-active'),
          subtle: v('color-brand-subtle'),
          'subtle-hover': v('color-brand-subtle-hover'),
          fg: v('color-brand-fg'),
          // Text/link shade of the brand: 4.5:1 on white whatever the property colour
          text: v('color-brand-text'),
          'on-dark': v('color-brand-on-dark'),
        },
        accent: {
          DEFAULT: v('color-accent'),
          hover: v('color-accent-hover'),
          subtle: v('color-accent-subtle'),
          fg: v('color-accent-fg'),
        },
        // Status: DEFAULT is AA as text on white and on -subtle.
        success: { ...status('success'), fg: v('color-success-fg') },
        danger: { ...status('danger'), hover: v('color-danger-hover'), fg: v('color-danger-fg') },
        warning: { ...status('warning'), fg: v('color-warning-fg') },
        info: { ...status('info'), fg: v('color-info-fg') },
        neutral: status('neutral'),
        surface: {
          DEFAULT: v('color-surface'),
          raised: v('color-surface-raised'),
          sunken: v('color-surface-sunken'),
        },
        text: {
          primary: v('color-text-primary'),
          secondary: v('color-text-secondary'),
          tertiary: v('color-text-tertiary'),
          placeholder: v('color-text-placeholder'),
          disabled: v('color-text-disabled'),
          inverse: v('color-text-inverse'),
        },
        border: {
          DEFAULT: v('color-border'),
          muted: v('color-border-muted'),
          strong: v('color-border-strong'),
          input: v('color-border-input'),
        },
        // Sidebar — always dark, never overridden by a property colour
        sidebar: {
          bg: v('color-sidebar-bg'),
          text: v('color-sidebar-text'),
          muted: v('color-sidebar-text-muted'),
          'text-active': v('color-sidebar-text-active'),
          'item-active': 'rgb(255 255 255 / 0.09)',
          'item-hover': 'rgb(255 255 255 / 0.05)',
          border: 'rgb(255 255 255 / 0.08)',
        },
        chart: {
          1: v('chart-1'),
          2: v('chart-2'),
          3: v('chart-3'),
          4: v('chart-4'),
          5: v('chart-5'),
          grid: v('chart-grid'),
        },
        background: v('color-bg'),
        // Property guest pages (decision 16): set by <PropertyTheme>
        prop: {
          DEFAULT: prop(''),
          hover: prop('hover'),
          soft: prop('soft'),
          ink: prop('ink'),
          text: prop('text'),
        },
        // Beddilo platform palette — fixed, never overridden
        bd: {
          violet: {
            DEFAULT: bd('violet'),
            50: bd('violet-50'),
            100: bd('violet-100'),
            200: bd('violet-200'),
            300: bd('violet-300'),
            400: bd('violet-400'),
            500: bd('violet-500'),
            600: bd('violet-600'),
            700: bd('violet-700'),
            800: bd('violet-700'),
            900: bd('violet-900'),
            950: bd('violet-950'),
          },
          lilac: {
            DEFAULT: bd('lilac'),
            50: bd('lilac-50'),
            200: bd('lilac-200'),
            300: bd('lilac-300'),
          },
          peach: {
            DEFAULT: bd('peach'),
            100: bd('peach-100'),
            300: bd('peach-300'),
            600: bd('peach-600'),
            700: bd('peach-700'),
          },
          coral: {
            DEFAULT: bd('coral'),
            100: bd('coral-100'),
            300: bd('coral-300'),
            700: bd('coral-700'),
          },
          plum: bd('plum'),
          slate: bd('slate'),
          ink: bd('ink'),
          mist: bd('mist'),
          success: bd('success'),
          danger: bd('danger'),
        },
      },

      fontFamily: {
        display: ['var(--font-display)', 'Lexend', 'sans-serif'],
        sans: ['var(--font-sans)', 'Inter', 'sans-serif'],
        // --font-cedi holds only Inter's ₵ (JetBrains Mono has none).
        // Mono is for references and codes only, never amounts.
        mono: ['var(--font-cedi)', 'var(--font-mono)', 'JetBrains Mono', 'monospace'],
      },

      // Type scale. Floor is 12 px (text-xs). Use the standard names or
      // arbitrary sizes (text-[13px], text-[15px]); custom size names are
      // avoided because tailwind-merge would read them as colours.
      fontSize: {
        xs: ['0.75rem', { lineHeight: '1rem', letterSpacing: '0.005em' }],
        sm: ['0.875rem', { lineHeight: '1.25rem', letterSpacing: '0' }],
        base: ['1rem', { lineHeight: '1.5rem', letterSpacing: '0' }],
        lg: ['1.125rem', { lineHeight: '1.75rem', letterSpacing: '-0.005em' }],
        xl: ['1.25rem', { lineHeight: '1.75rem', letterSpacing: '-0.01em' }],
        '2xl': ['1.5rem', { lineHeight: '2rem', letterSpacing: '-0.015em' }],
        '3xl': ['1.875rem', { lineHeight: '2.25rem', letterSpacing: '-0.02em' }],
        '4xl': ['2.25rem', { lineHeight: '2.5rem', letterSpacing: '-0.025em' }],
        '5xl': ['3rem', { lineHeight: '3.25rem', letterSpacing: '-0.03em' }],
        '6xl': ['3.75rem', { lineHeight: '4rem', letterSpacing: '-0.03em' }],
      },

      // Elevation: only things that float get shadows. Cards use borders.
      boxShadow: {
        xs: '0 1px 2px rgba(28, 27, 24, 0.05)',
        sm: '0 1px 2px rgba(28, 27, 24, 0.06), 0 1px 3px rgba(28, 27, 24, 0.06)',
        md: '0 4px 12px -2px rgba(28, 27, 24, 0.10), 0 2px 4px -2px rgba(28, 27, 24, 0.06)',
        lg: '0 12px 24px -6px rgba(28, 27, 24, 0.14), 0 4px 8px -4px rgba(28, 27, 24, 0.06)',
        xl: '0 24px 48px -12px rgba(28, 27, 24, 0.22), 0 8px 16px -8px rgba(28, 27, 24, 0.08)',
        float: 'var(--bd-shadow-float)',
        focus: '0 0 0 3px hsl(var(--color-brand-text) / 0.25)',
        'focus-danger': '0 0 0 3px hsl(var(--color-danger) / 0.2)',
      },

      spacing: {
        '4.5': '1.125rem',
        '13': '3.25rem',
        '18': '4.5rem',
        '22': '5.5rem',
        sidebar: '15.5rem',            // 248 px
        'sidebar-collapsed': '4rem',   // 64 px
        header: 'var(--header-h)',
        tabbar: 'var(--tabbar-h)',
      },

      maxWidth: {
        page: '80rem',     // 1280 list and dashboard pages
        wide: '90rem',     // 1440 wide tables
        form: '45rem',     // 720 forms and settings
        reading: '47.5rem',// 760 digest, AI, long text
      },

      transitionDuration: {
        micro: '75ms',
        fast: '120ms',
        base: '180ms',
        smooth: '220ms',
        slow: '300ms',
      },

      transitionTimingFunction: {
        standard: 'cubic-bezier(0.2, 0, 0, 1)',
        enter: 'cubic-bezier(0.16, 1, 0.3, 1)',
        exit: 'cubic-bezier(0.4, 0, 1, 1)',
        out: 'cubic-bezier(0.16, 1, 0.3, 1)',
        spring: 'cubic-bezier(0.16, 1, 0.3, 1)', // legacy name, no overshoot
      },

      keyframes: {
        fadeIn: {
          '0%': { opacity: '0', transform: 'translateY(4px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        slideInRight: {
          '0%': { transform: 'translateX(100%)' },
          '100%': { transform: 'translateX(0)' },
        },
        slideOutRight: {
          '0%': { transform: 'translateX(0)' },
          '100%': { transform: 'translateX(100%)' },
        },
        scaleIn: {
          '0%': { opacity: '0', transform: 'scale(0.97)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        slideUpFade: {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        pulse: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.4' },
        },
      },
      animation: {
        'fade-in': 'fadeIn 180ms var(--ease-enter) forwards',
        'slide-in-right': 'slideInRight 220ms var(--ease-enter) forwards',
        'slide-out-right': 'slideOutRight 180ms var(--ease-exit) forwards',
        'scale-in': 'scaleIn 180ms var(--ease-enter) forwards',
        'slide-up-fade': 'slideUpFade 180ms var(--ease-enter) forwards',
        'pulse-subtle': 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },

      screens: {
        xs: '480px',
        sm: '640px',
        md: '768px',
        lg: '1024px',
        xl: '1280px',
        '2xl': '1536px',
      },
    },
  },

  plugins: [animatePlugin],
}

export default config
