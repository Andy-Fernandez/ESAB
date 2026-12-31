import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Banknote,
  CarFront,
  Check,
  ChevronDown,
  ChevronLeft,
  CircleAlert,
  ClipboardCheck,
  FileOutput,
  FileText,
  LockKeyhole,
  PackageCheck,
  Plus,
  Trash2,
  UserRound,
  Wrench,
} from 'lucide-react'
import {
  categories,
  inventoryItems,
  lineAmount,
  lineError,
  money,
  newLine,
  orderErrors,
  statuses,
  totals,
  type Category,
  type Line,
  type Order,
} from './model'
import { type Service } from './demo'
import { Confirm, Field, Fold, Modal, Section } from './Common'
import { groupIcons, ServiceList } from './Services'
import { ExportOptions } from './Exchange'

const steps = ['Recepción', 'Trabajos', 'Cobro', 'Exportar']
const stepIcons = [ClipboardCheck, Wrench, Banknote, FileOutput]

function MobileTotals({ total, balance }: { total: number; balance: number }) {
  const bar = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const viewport = window.visualViewport
    const el = bar.current
    if (!viewport || !el) return
    // En algunos teléfonos el teclado solo reduce el área visible de la página.
    const position = () => {
      const gap = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)
      el.style.bottom = viewport.scale === 1 ? gap + 'px' : '0px'
    }
    const reveal = () => {
      position()
      const field = document.activeElement
      if (!field?.matches('input[inputmode=decimal]') || !el.offsetHeight || viewport.scale !== 1) return
      const overlap = field.getBoundingClientRect().bottom + 12 - el.getBoundingClientRect().top
      if (overlap > 0) window.scrollBy(0, overlap)
    }
    viewport.addEventListener('resize', reveal)
    viewport.addEventListener('scroll', position)
    document.addEventListener('focusin', reveal)
    return () => {
      viewport.removeEventListener('resize', reveal)
      viewport.removeEventListener('scroll', position)
      document.removeEventListener('focusin', reveal)
    }
  }, [])
  return (
    <div className="mobile-totals" ref={bar} aria-hidden="true">
      <span>
        Total <b>{money(total)}</b>
      </span>
      <span>
        Saldo <b>{money(balance)}</b>
      </span>
    </div>
  )
}

function Summary({ order }: { order: Order }) {
  const { byCategory, gross, total, balance } = totals(order)
  return (
    <aside className="panel summary">
      <h2>Resumen de la orden</h2>
      <dl className="amounts">
        {categories.map((c) => (
          <div key={c}>
            <dt>{c}</dt>
            <dd>{money(byCategory[c])}</dd>
          </div>
        ))}
        <div>
          <dt>Descuento</dt>
          <dd>− {money(gross - total)}</dd>
        </div>
        <div className="strong">
          <dt>Total</dt>
          <dd>{money(total)}</dd>
        </div>
        <div>
          <dt>Anticipo</dt>
          <dd>{money(total - balance)}</dd>
        </div>
        <div className="strong balance">
          <dt>Saldo</dt>
          <dd>{money(balance)}</dd>
        </div>
      </dl>
      {order.lines.some(lineError) && (
        <p className="error">Revisa los trabajos incompletos. El total es parcial.</p>
      )}
    </aside>
  )
}

type Props = {
  order: Order
  services: Service[]
  change: (patch: Partial<Order>) => void
  step: number
  go: (n: number) => void
  saving: string
}
export function Editor({ order: o, services, change, step, go, saving }: Props) {
  const [picker, setPicker] = useState<Category | 'all'>()
  const [removing, setRemoving] = useState<Line>()
  const { total, balance } = totals(o)
  function field(key: keyof Order, label: string, opts: Partial<React.ComponentProps<typeof Field>> = {}) {
    return (
      <Field
        label={label}
        value={String(o[key])}
        change={(value) => change({ [key]: key === 'plate' ? value.toUpperCase() : value })}
        {...opts}
      />
    )
  }
  function updateItem(id: string, patch: Partial<Line>) {
    change({ lines: o.lines.map((l) => (l.id === id ? { ...l, ...patch } : l)) })
  }
  function addItem(s: Service) {
    const line = { ...newLine(s.category), description: s.description, price: s.price, cost: s.cost }
    change({ lines: [...o.lines, line] })
    setPicker(undefined)
    requestAnimationFrame(() => {
      const el = document.getElementById('line-' + line.id)
      if (!(el instanceof HTMLDetailsElement)) return
      const manual = !line.description.trim()
      if (manual) el.open = true
      const target = manual ? el.querySelector('input') : el.querySelector('summary')
      target?.scrollIntoView({ block: 'center' })
      target?.focus({ preventScroll: true })
    })
  }
  const reviewed = inventoryItems.filter((k) => o.inventory[k]).length
  const example = o.demo && /^DEMO-(\d+)$/i.exec(o.number)
  return (
    <>
      <div className="crumb">
        <a href="#ordenes">
          <ChevronLeft />
          Volver
        </a>
        <span role="status" className={saving === 'Sin guardar' ? 'unsaved' : undefined}>
          {saving === 'Guardado en este dispositivo' && <Check size={17} aria-hidden="true" />}
          {saving === 'Sin guardar' && <CircleAlert size={17} aria-hidden="true" />}
          {saving}
        </span>
      </div>
      <div className="editor-heading">
        <h1>
          {example
            ? 'Orden de ejemplo ' + example[1]
            : o.number
              ? 'Orden N.º ' + o.number
              : 'Orden sin número'}
        </h1>
        {o.plate && <b className="plate">{o.plate}</b>}
      </div>
      <nav className="steps" aria-label="Secciones de la orden">
        {steps.map((s, i) => {
          const Icon = stepIcons[i]
          return (
            <button key={s} aria-current={step === i ? 'step' : undefined} onClick={() => go(i)}>
              <Icon size={21} />
              {s}
            </button>
          )
        })}
      </nav>
      <div className="editor-grid">
        <div className="stack">
          {step === 0 && (
            <>
              <Section icon={UserRound} title="Cliente e ingreso">
                <div className="fields">
                  {field('client', 'Cliente', { placeholder: 'Nombre y apellido' })}
                  {field('phone', 'Celular', { kind: 'tel', placeholder: 'Número de contacto' })}
                  {field('number', 'N.º de orden')}
                  {field('date', 'Fecha de ingreso', { kind: 'date' })}
                </div>
              </Section>
              <Section icon={CarFront} title="Vehículo">
                <div className="fields">
                  {field('plate', 'Placa', { placeholder: '1234 ABC' })}
                  {field('vehicle', 'Marca y modelo', { placeholder: 'Ej. Toyota Corolla' })}
                  {field('color', 'Color', {
                    options: ['Rojo', 'Plata', 'Blanco', 'Negro', 'Gris', 'Azul', 'Verde', 'Amarillo'],
                  })}
                  {field('mileage', 'Kilometraje', { kind: 'numeric' })}
                  {field('nextMileage', 'Próximo mantenimiento (km)', { kind: 'numeric', full: true })}
                  {field('request', 'Solicitud del cliente', {
                    kind: 'area',
                    full: true,
                    placeholder: '¿Qué necesita el vehículo?',
                  })}
                  {field('observations', 'Observaciones', {
                    kind: 'area',
                    full: true,
                    hint: 'El cliente verá estas observaciones en su PDF.',
                  })}
                </div>
              </Section>
              <Fold title={'Inventario · ' + reviewed + ' de ' + inventoryItems.length} icon={PackageCheck}>
                <div className="fields">
                  {inventoryItems.map((k) => (
                    <label key={k} className="field">
                      {k}
                      <select
                        value={o.inventory[k] || ''}
                        onChange={(e) => change({ inventory: { ...o.inventory, [k]: e.target.value } })}
                      >
                        <option value="">Sin revisar</option>
                        {statuses.map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                    </label>
                  ))}
                  {field('otherInventory', 'Detalle de otros', { full: true })}
                </div>
              </Fold>
            </>
          )}
          {step === 1 && (
            <>
              <button className="primary" onClick={() => setPicker('all')}>
                <Plus />
                Agregar servicio o repuesto
              </button>
              {categories.map((c, i) => {
                const lines = o.lines.filter((l) => l.category === c)
                return (
                  <Section
                    title={c}
                    icon={groupIcons[i]}
                    key={c}
                    extra={
                      <button
                        className="icon outlined"
                        aria-label={'Agregar en ' + c}
                        onClick={() => setPicker(c)}
                      >
                        <Plus />
                      </button>
                    }
                  >
                    {!lines.length ? (
                      <p>Aún no hay conceptos en esta sección.</p>
                    ) : (
                      lines.map((l) => {
                        const name = l.description.trim()
                        const id = 'line-' + l.id
                        const error = lineError(l)
                        return (
                          <details key={l.id} className="line" id={id}>
                            <summary aria-describedby={error ? id + '-error' : undefined}>
                              <span className="line-name">{name || 'Concepto sin nombre'}</span>
                              <b className="line-amount">{money(lineAmount(l))}</b>
                              <ChevronDown className="chev" size={24} aria-hidden="true" />
                            </summary>
                            <div className="line-body">
                              <Field
                                label="Descripción"
                                value={l.description}
                                change={(description) => updateItem(l.id, { description })}
                              />
                              <div className="fields">
                                <Field
                                  label="Cantidad"
                                  kind="decimal"
                                  value={l.quantity}
                                  change={(quantity) => updateItem(l.id, { quantity })}
                                />
                                <Field
                                  label="Precio unitario (Bs)"
                                  kind="decimal"
                                  value={l.price}
                                  change={(price) => updateItem(l.id, { price })}
                                />
                              </div>
                              <div className="row line-end">
                                <details>
                                  <summary>
                                    <LockKeyhole size={16} aria-hidden="true" />
                                    Costo interno
                                  </summary>
                                  <Field
                                    label="Costo unitario (Bs)"
                                    kind="decimal"
                                    value={l.cost}
                                    change={(cost) => updateItem(l.id, { cost })}
                                  />
                                </details>
                                <button
                                  type="button"
                                  className="icon danger"
                                  aria-label={'Eliminar ' + (name || 'concepto')}
                                  onClick={() => setRemoving(l)}
                                >
                                  <Trash2 size={19} />
                                </button>
                              </div>
                              {error && (
                                <p className="error" id={id + '-error'}>
                                  {error}
                                </p>
                              )}
                            </div>
                          </details>
                        )
                      })
                    )}
                  </Section>
                )
              })}
              {picker && (
                <Modal title="Agregar a la orden" close={() => setPicker(undefined)}>
                  <ServiceList
                    services={services}
                    pick={addItem}
                    group={picker === 'all' ? undefined : picker}
                  />
                </Modal>
              )}
              {removing && (
                <Confirm
                  title="¿Quitar este concepto?"
                  ok="Quitar"
                  close={() => setRemoving(undefined)}
                  yes={() => {
                    change({ lines: o.lines.filter((x) => x.id !== removing.id) })
                    setRemoving(undefined)
                  }}
                >
                  {removing.description || 'El concepto'} se quitará solo de esta orden.
                </Confirm>
              )}
            </>
          )}
          {step === 2 && (
            <>
              <Section title="Cobro" icon={Banknote}>
                <div className="fields">
                  {field('discount', 'Descuento (Bs)', { kind: 'decimal', placeholder: '0,00' })}
                  {field('advance', 'Anticipo (Bs)', { kind: 'decimal', placeholder: '0,00' })}
                  {field('payment', 'Forma de pago', {
                    full: true,
                    options: ['Efectivo', 'QR', 'Transferencia', 'Tarjeta', 'Mixto'],
                  })}
                </div>
                {orderErrors(o)
                  .filter((err) => /descuento|anticipo/.test(err))
                  .map((err) => (
                    <p role="alert" className="error" key={err}>
                      {err}
                    </p>
                  ))}
              </Section>
              <Section title="Entrega" icon={FileText}>
                <div className="fields">
                  {field('receivedBy', 'Recibido por')}
                  {field('authorizedBy', 'Autorizado por')}
                  {field('expectedDate', 'Entrega prevista', { kind: 'date' })}
                  {field('deliveryDate', 'Fecha de entrega', {
                    kind: 'date',
                    hint: 'Al indicar una fecha pasa a Entregadas.',
                  })}
                  {field('warranty', 'Garantía', { kind: 'area', full: true })}
                  {field('recommendation', 'Recomendación', { kind: 'area', full: true })}
                </div>
              </Section>
            </>
          )}
          {(step === 1 || step === 2) && (
            <Fold title="Solo para el taller" icon={LockKeyhole}>
              <p>Estos datos se excluyen del PDF del cliente.</p>
              <div className="fields">
                {field('mechanic', 'Mecánico', { full: true })}
                {field('diagnosis', 'Diagnóstico interno', { full: true, kind: 'area' })}
                {field('control', 'Control final', { full: true, kind: 'area' })}
                {field('notes', 'Notas privadas', { full: true, kind: 'area' })}
              </div>
            </Fold>
          )}
          {step === 3 && <ExportOptions order={o} />}
          <div className="row foot-actions">
            {step > 0 ? (
              <button className="secondary" onClick={() => go(step - 1)}>
                <ArrowLeft />
                Atrás
              </button>
            ) : (
              <span />
            )}
            {step < 3 ? (
              <button className="primary" onClick={() => go(step + 1)}>
                {step === 2 ? 'Revisar orden' : steps[step + 1]}
                <ArrowRight />
              </button>
            ) : (
              <a href="#ordenes" className="primary">
                Ver órdenes
              </a>
            )}
          </div>
        </div>
        <Summary order={o} />
      </div>
      <MobileTotals total={total} balance={balance} />
    </>
  )
}
