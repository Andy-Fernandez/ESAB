import prompt from '../ejemplos/instrucciones-chatgpt.txt?raw'
import { useEffect, useRef, useState } from 'react'
import {
  Check,
  ChevronRight,
  ClipboardCopy,
  Download,
  FileCheck2,
  FileDown,
  FileSpreadsheet,
  FileText,
  Import,
  LockKeyhole,
  MessagesSquare,
  Share2,
  Upload,
} from 'lucide-react'
import { asFile, download } from './platform'
import { dateLabel, Fold, Modal, Section } from './Common'
import { money, orderErrors, totals, type Order } from './model'

type Choice = 'client' | 'internal' | 'xlsx' | 'csv'
const options = {
  client: ['PDF para cliente', 'Precios de venta y saldo, sin costos ni notas internas.'],
  internal: ['PDF interno', 'Incluye costos y notas del taller.'],
  xlsx: ['Excel editable', 'Para continuar en otro dispositivo o guardar una copia.'],
  csv: ['CSV editable', 'Para hojas de cálculo o para completar con ChatGPT.'],
} as const

export function ExportOptions({ order }: { order: Order }) {
  const [file, setFile] = useState<File>()
  const [waiting, setWaiting] = useState(false)
  const [error, setError] = useState('')
  const [choice, setChoice] = useState<Choice>('client')
  const errors = orderErrors(order)
  async function prepare(kind: Choice) {
    setWaiting(true)
    setChoice(kind)
    setError('')
    try {
      const pdf = kind === 'client' || kind === 'internal'
      const blob = pdf
        ? await (await import('./pdf')).exportPdf(order, kind)
        : await (await import('./files')).exportOrder(order, kind)
      const stem =
        'OT-' +
        (order.number.trim().slice(0, 30) || 'borrador') +
        (kind === 'client' ? '-cliente' : '-interna')
      setFile(asFile(blob, stem + '.' + (pdf ? 'pdf' : kind)))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo preparar el archivo. Vuelve a intentarlo.')
    } finally {
      setWaiting(false)
    }
  }
  const button = (key: Choice) => (
    <button
      className="file-row"
      disabled={waiting || (key === 'client' && !!errors.length)}
      onClick={() => void prepare(key)}
    >
      {key === 'xlsx' || key === 'csv' ? <FileSpreadsheet /> : <FileText />}
      <span>
        <b>{options[key][0]}</b>
        <small>{options[key][1]}</small>
      </span>
      <ChevronRight />
    </button>
  )
  return (
    <>
      <Section title="Para el cliente" icon={FileCheck2}>
        {errors.length > 0 && (
          <div className="warning">
            <b>Para emitir el PDF del cliente</b>
            <ul>
              {errors.map((x, i) => (
                <li key={i}>{x}</li>
              ))}
            </ul>
            Puedes compartir el avance con el taller en Excel o CSV.
          </div>
        )}
        {button('client')}
      </Section>
      <Section title="Solo para el taller" icon={LockKeyhole}>
        <p>
          Estos archivos incluyen la información privada del taller. Para continuar la edición, comparte el
          Excel o CSV aunque falten datos.
        </p>
        {button('xlsx')}
        {button('csv')}
        {button('internal')}
      </Section>
      {waiting && (
        <div className="toast" role="status">
          Preparando archivo…
        </div>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {file && (
        <Ready
          file={file}
          label={options[choice][0]}
          internal={choice !== 'client'}
          close={() => setFile(undefined)}
        />
      )}
    </>
  )
}

function Ready({
  file,
  label,
  internal,
  close,
}: {
  file: File
  label: string
  internal: boolean
  close: () => void
}) {
  const [url, setUrl] = useState('')
  const [error, setError] = useState('')
  const pdf = file.name.endsWith('.pdf')
  const shareable = navigator.canShare?.({ files: [file] })
  useEffect(() => {
    const src = URL.createObjectURL(file)
    setUrl(src)
    return () => URL.revokeObjectURL(src)
  }, [file])
  async function share() {
    try {
      await navigator.share({ files: [file], title: label })
      close()
    } catch (e) {
      if ((e as Error).name !== 'AbortError')
        setError('Descarga el archivo y adjúntalo como documento en WhatsApp.')
    }
  }
  return (
    <Modal title={label} wide={pdf} close={close}>
      <p className={internal ? 'warning' : 'hint'}>
        {internal
          ? 'Contiene datos privados. Compártelo solo con el taller.'
          : 'Listo para entregar al cliente.'}
      </p>
      {pdf && url && (
        <>
          <iframe title="Vista previa del PDF" src={url + '#toolbar=0&view=FitH'} />
          <a className="text link" href={url} target="_blank" rel="noreferrer">
            Abrir PDF completo
          </a>
        </>
      )}
      {!pdf && (
        <div className="ready-file">
          <FileSpreadsheet />
          {file.name}
        </div>
      )}
      {!shareable && <p>Para enviarlo por WhatsApp, descárgalo y adjúntalo como documento en el chat.</p>}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <div className="actions">
        <button
          className={shareable ? 'secondary' : 'primary'}
          onClick={() => {
            download(file)
            close()
          }}
        >
          <Download />
          Descargar
        </button>
        {shareable && (
          <button className="primary" onClick={() => void share()}>
            <Share2 />
            Compartir
          </button>
        )}
      </div>
    </Modal>
  )
}

type ImportProps = {
  source?: File | string
  orders: Order[]
  close: () => void
  accept: (o: Order, replace?: string) => void
}
export function ImportModal({ source, orders, close, accept }: ImportProps) {
  const [draft, setDraft] = useState<Order>()
  const [filename, setFilename] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(typeof source === 'string' ? source : '')
  const [replacement, setReplacement] = useState<{ id: string; updatedAt: number }>()
  const readId = useRef(0)
  const input = useRef<HTMLInputElement>(null)
  async function load(file: File) {
    const request = ++readId.current
    setDraft(undefined)
    setReplacement(undefined)
    setError('')
    setFilename(file.name)
    setBusy(true)
    try {
      const { importOrder } = await import('./files')
      const next = await importOrder(file)
      if (request === readId.current) setDraft(next)
    } catch (e) {
      if (request === readId.current)
        setError(e instanceof Error ? e.message : 'No pudimos leer la orden. Revisa el archivo.')
    } finally {
      if (request === readId.current) setBusy(false)
    }
  }
  useEffect(() => {
    if (source instanceof File) void load(source)
    return () => {
      readId.current++
    }
  }, [source])
  const existing = draft?.number.trim() ? orders.filter((o) => o.number.trim() === draft.number.trim()) : []
  // Una actualización desde otra pestaña invalida la confirmación anterior.
  const replacing =
    existing.length === 1 &&
    replacement?.id === existing[0].id &&
    replacement.updatedAt === existing[0].updatedAt
  return (
    <Modal title={draft ? 'Revisar importación' : 'Importar orden'} close={close}>
      {!draft ? (
        <div className="stack">
          <p>
            Abre una orden de Excel o CSV, incluso si está incompleta. Puedes terminar de llenarla aquí.
          </p>
          <button
            className="dropzone"
            disabled={busy}
            onClick={() => input.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault()
              if (e.dataTransfer.files.length === 1) void load(e.dataTransfer.files[0])
              else setError('Elige un solo archivo.')
            }}
          >
            <Upload size={32} />
            <b>{busy ? 'Leyendo archivo…' : 'Seleccionar archivo'}</b>
            <small>Excel (.xlsx) o CSV · Hasta 2 MB</small>
          </button>
          <input
            type="file"
            aria-label="Archivo de orden"
            hidden
            ref={input}
            accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) void load(f)
              e.target.value = ''
            }}
          />
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <p>¿Lo recibiste en WhatsApp? Guarda el documento en Archivos o Descargas y selecciónalo aquí.</p>
          <a className="text link" href="#plantillas" onClick={close}>
            Ver plantillas y ayuda <ChevronRight />
          </a>
        </div>
      ) : (
        <div className="stack">
          <div className="ready-file">
            <FileSpreadsheet />
            {filename}
          </div>
          <dl className="amounts">
            {[
              ['N.º de orden', draft.number || 'Se asignará uno'],
              ['Ingreso', dateLabel(draft.date)],
              ['Cliente', draft.client],
              ['Vehículo', draft.vehicle],
              ['Placa', draft.plate],
              ['Conceptos', draft.lines.length],
              ['Total parcial', money(totals(draft).total)],
            ].map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v || 'Pendiente'}</dd>
              </div>
            ))}
          </dl>
          {existing.length > 0 && (
            <div className="warning">
              {replacing
                ? 'Se reemplazará la orden de ' +
                  (existing[0].plate || existing[0].client || existing[0].number) +
                  ', incluidos sus cambios locales. Esta acción no se puede deshacer.'
                : 'Ya existe ese número en el dispositivo. Puedes conservar ambos con un nuevo número.'}
            </div>
          )}
          {!replacing && (
            <button
              className="primary"
              onClick={() => accept({ ...draft, number: existing.length ? '' : draft.number })}
            >
              <Import />
              {existing.length ? 'Importar como copia' : 'Importar orden'}
            </button>
          )}
          {existing.length === 1 && (
            <button
              className="secondary danger"
              onClick={() =>
                replacing
                  ? accept(draft, existing[0].id)
                  : setReplacement({ id: existing[0].id, updatedAt: existing[0].updatedAt })
              }
            >
              {replacing ? 'Sí, reemplazar orden' : 'Reemplazar la existente'}
            </button>
          )}
          <button
            className="text"
            onClick={() => {
              if (replacing) setReplacement(undefined)
              else setDraft(undefined)
            }}
          >
            {replacing ? 'Cancelar' : 'Elegir otro archivo'}
          </button>
        </div>
      )}
    </Modal>
  )
}

export function Templates({ open }: { open: () => void }) {
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  async function get(kind: 'csv' | 'xlsx') {
    setBusy(kind)
    setError('')
    try {
      const blob = await (await import('./files')).exportTemplate(kind)
      download(asFile(blob, 'ESAB-plantilla.' + kind))
    } catch {
      setError('No se pudo preparar la plantilla. Vuelve a intentarlo.')
    } finally {
      setBusy('')
    }
  }
  return (
    <>
      <div className="intro">
        <div>
          <h1>Plantillas</h1>
          <p>Una orden por archivo. Completa solo los datos que tengas.</p>
        </div>
        <button className="primary" onClick={open}>
          <Upload />
          Importar
        </button>
      </div>
      <div className="stack reading">
        <Section icon={FileDown} title="Descargar plantilla">
          {(['xlsx', 'csv'] as const).map((k) => (
            <button key={k} className="file-row" onClick={() => void get(k)} disabled={!!busy}>
              <FileSpreadsheet />
              <span>
                <b>{busy === k ? 'Preparando…' : k === 'xlsx' ? 'Plantilla Excel' : 'Plantilla CSV'}</b>
                <small>
                  {k === 'xlsx'
                    ? 'Completa las hojas Orden y Trabajos.'
                    : 'Usa una fila por trabajo y los datos del cliente en la primera fila.'}
                </small>
              </span>
              <Download />
            </button>
          ))}
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
        </Section>
        <Section icon={MessagesSquare} title="Continuar por WhatsApp">
          <ol>
            <li>
              Abre una orden y pulsa <b>Exportar → Excel editable</b>. Si ves «Compartir», elige WhatsApp.
              También puedes descargar el archivo y adjuntarlo como documento.
            </li>
            <li>
              En el otro teléfono usa <b>Compartir → ESAB</b> si aparece. En iPhone o si no aparece, guarda
              el archivo y abre <b>ESAB → Importar</b>.
            </li>
            <li>
              Revisa los datos y confirma. Cada dispositivo guarda su propia copia. Para devolver los
              cambios, vuelve a compartir el archivo.
            </li>
          </ol>
          <p className="warning">
            El Excel y el CSV incluyen datos internos. Para el cliente usa únicamente su PDF.
          </p>
        </Section>
        <Fold title="Llenar por dictado con ChatGPT" icon={ClipboardCopy}>
          <p>
            Adjunta la plantilla y copia esta instrucción antes de dictar. Revisa el archivo generado al
            importarlo. Evita compartir información privada sin permiso.
          </p>
          <blockquote>{prompt}</blockquote>
          <button
            className="secondary"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(prompt)
                setCopied(true)
              } catch {
                setError('Selecciona el texto de la instrucción para copiarlo.')
              }
            }}
          >
            {copied ? <Check /> : <ClipboardCopy />}
            {copied ? 'Instrucción copiada' : 'Copiar instrucción'}
          </button>
        </Fold>
      </div>
    </>
  )
}
