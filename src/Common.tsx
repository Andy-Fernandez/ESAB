import { useEffect, useId, useRef, type ReactNode } from 'react'
import { ChevronDown, Search, X, type LucideIcon } from 'lucide-react'

export function Modal({
  title,
  close,
  children,
  wide = false,
}: {
  title: string
  close: () => void
  children: ReactNode
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      el.close()
      document.body.style.overflow = previous
    }
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className={wide ? 'wide' : ''}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="modal-inner">
        <div className="modal-title">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="icon" aria-label="Cerrar" onClick={close}>
            <X />
          </button>
        </div>
        <div className="modal-content">{children}</div>
      </div>
    </dialog>
  )
}

export function SearchBar({
  value,
  change,
  hint,
}: {
  value: string
  change: (s: string) => void
  hint: string
}) {
  return (
    <label className="search">
      <Search size={21} />
      <input
        type="search"
        placeholder={hint}
        aria-label={hint}
        value={value}
        onChange={(e) => change(e.target.value)}
      />
    </label>
  )
}
export function plain(s: string) {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f\s-]/g, '')
    .toLowerCase()
}
export function Section({
  icon: Icon,
  title,
  children,
  extra,
}: {
  icon: LucideIcon
  title: string
  children: ReactNode
  extra?: ReactNode
}) {
  return (
    <section className="panel">
      <div className="row section-title">
        <h2>
          <Icon />
          {title}
        </h2>
        {extra}
      </div>
      {children}
    </section>
  )
}
export function Fold({
  title,
  children,
  icon: Icon,
}: {
  title: string
  children: ReactNode
  icon: LucideIcon
}) {
  return (
    <details className="panel">
      <summary>
        <Icon />
        {title}
        <ChevronDown className="chev" />
      </summary>
      <div className="reveal">{children}</div>
    </details>
  )
}
export function Field({
  label,
  value,
  change,
  kind = 'text',
  hint,
  placeholder,
  full = false,
  options,
}: {
  label: string
  value: string
  change: (v: string) => void
  kind?: 'text' | 'tel' | 'decimal' | 'date' | 'numeric' | 'area'
  hint?: string
  placeholder?: string
  full?: boolean
  options?: string[]
}) {
  const id = useId()
  const props = {
    value,
    placeholder,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => change(e.target.value),
    maxLength: 10000,
  }
  return (
    <div className={'field' + (full ? ' full' : '')}>
      <label htmlFor={id}>{label}</label>
      {kind === 'area' ? (
        <textarea id={id} rows={3} {...props} />
      ) : (
        <input
          id={id}
          list={options ? id + 'list' : undefined}
          type={kind === 'date' || kind === 'tel' ? kind : 'text'}
          inputMode={kind === 'decimal' || kind === 'numeric' ? kind : undefined}
          {...props}
        />
      )}
      {options && (
        <datalist id={id + 'list'}>
          {options.map((option) => (
            <option key={option} value={option} />
          ))}
        </datalist>
      )}
      {hint && <small>{hint}</small>}
    </div>
  )
}
export function Confirm({
  title,
  children,
  ok,
  close,
  yes,
}: {
  title: string
  children: ReactNode
  ok: string
  close: () => void
  yes: () => void
}) {
  return (
    <Modal title={title} close={close}>
      <p>{children}</p>
      <div className="actions">
        <button className="secondary" onClick={close}>
          Cancelar
        </button>
        <button className="primary" onClick={yes}>
          {ok}
        </button>
      </div>
    </Modal>
  )
}
export const dateLabel = (date: string) => (date ? date.split('-').reverse().join('/') : 'Sin fecha')
