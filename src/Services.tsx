import { useState } from 'react'
import { ChevronRight, CirclePlus, Cog, Package, Pencil, Plus, Trash2, Wrench } from 'lucide-react'
import { categories, isAmount, money, newLine, type Category } from './model'
import { type Service } from './demo'
import { Confirm, Field, Modal, plain, SearchBar, Section } from './Common'

export const groupIcons = [Wrench, Cog, Package]
export function ServiceList({
  services,
  pick,
  edit = false,
  group,
}: {
  services: Service[]
  pick: (s: Service) => void
  edit?: boolean
  group?: Category
}) {
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState(group || '')
  const selected = services.filter(
    (s) => (!filter || s.category === filter) && plain(s.description).includes(plain(q)),
  )
  return (
    <div className="stack">
      <div className="toolbar">
        <SearchBar hint="Buscar servicio o repuesto" value={q} change={setQ} />
        <select
          aria-label="Filtrar por categoría"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="">Todas las categorías</option>
          {categories.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </div>
      {categories.map((category, i) => {
        const filtered = selected.filter((s) => s.category === category)
        return filtered.length ? (
          <Section key={category} title={category} icon={groupIcons[i]}>
            <div className="rows">
              {filtered.map((s) => (
                <button className="service-row" key={s.id} onClick={() => pick(s)}>
                  <span>{s.description}</span>
                  <b>{money(Number(s.price.replace(',', '.')))}</b>
                  {edit ? <Pencil size={18} /> : <CirclePlus size={21} />}
                </button>
              ))}
            </div>
          </Section>
        ) : null
      })}
      {!selected.length && (
        <p className="empty">No hay coincidencias. Prueba con otro nombre o categoría.</p>
      )}
      {!edit && (
        <button
          className="secondary manual"
          onClick={() => pick(newLine((filter || categories[0]) as Category))}
        >
          <Plus />
          Agregar concepto libre
          <ChevronRight />
        </button>
      )}
    </div>
  )
}

export function Catalog({ services, save }: { services: Service[]; save: (s: Service[]) => void }) {
  const [draft, setDraft] = useState<Service | null>(null)
  const [error, setError] = useState('')
  const [remove, setRemove] = useState(false)
  const exists = services.some((s) => s.id === draft?.id)
  const close = () => {
    setDraft(null)
    setError('')
    setRemove(false)
  }
  function submit() {
    if (!draft) return
    if (!draft.description.trim()) return setError('Escribe el nombre del servicio o repuesto.')
    if (!isAmount(draft.price) || (draft.cost.trim() && !isAmount(draft.cost)))
      return setError('Revisa el precio y el costo. Usa montos positivos o cero y hasta dos decimales.')
    save(exists ? services.map((s) => (s.id === draft.id ? draft : s)) : [...services, draft])
    close()
  }
  return (
    <>
      <div className="intro">
        <div>
          <h1>Catálogo de servicios</h1>
          <p>Los precios iniciales son de ejemplo. Al editarlos, se aplicarán a los próximos trabajos.</p>
        </div>
        <button className="primary" onClick={() => setDraft(newLine('Reparaciones'))}>
          <Plus />
          Nuevo concepto
        </button>
      </div>
      <ServiceList services={services} pick={setDraft} edit />
      {draft && !remove && (
        <Modal title={exists ? 'Editar concepto' : 'Nuevo concepto'} close={close}>
          <div className="fields">
            <label className="field full">
              Categoría
              <select
                value={draft.category}
                onChange={(e) => setDraft({ ...draft, category: e.target.value as Category })}
              >
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <Field
              label="Nombre"
              full
              value={draft.description}
              change={(description) => setDraft({ ...draft, description })}
            />
            <Field
              label="Precio base (Bs)"
              kind="decimal"
              value={draft.price}
              change={(price) => setDraft({ ...draft, price })}
            />
            <Field
              label="Costo interno (Bs)"
              kind="decimal"
              value={draft.cost}
              change={(cost) => setDraft({ ...draft, cost })}
            />
          </div>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <div className="row actions">
            {exists && (
              <button className="text danger" onClick={() => setRemove(true)}>
                <Trash2 />
                Eliminar
              </button>
            )}
            <button className="primary" onClick={submit}>
              Guardar
            </button>
          </div>
        </Modal>
      )}
      {draft && remove && (
        <Confirm
          title="¿Eliminar del catálogo?"
          ok="Eliminar"
          close={() => setRemove(false)}
          yes={() => {
            save(services.filter((s) => s.id !== draft.id))
            close()
          }}
        >
          Las órdenes que ya incluyen «{draft.description}» conservarán todos sus datos.
        </Confirm>
      )}
    </>
  )
}
