// Public layout — no auth, no sidebar. Used for the hosted booking page
// (/book) and the property-branded guest pages (check-in, ordering, visit,
// portal). A plain white canvas: each page brings its own colour.
export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen bg-white">{children}</div>
}
