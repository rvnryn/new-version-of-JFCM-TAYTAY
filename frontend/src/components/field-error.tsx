type Props = {
  message?: string
}

/** Consistent inline error style used by every form in the portal. */
export default function FieldError({ message }: Props) {
  if (!message) return null
  return (
    <p className="mt-2 border border-[#d99a78] bg-[#fff4ed] px-3 py-2 text-xs font-semibold text-[#843b25]" role="alert">
      {message}
    </p>
  )
}
