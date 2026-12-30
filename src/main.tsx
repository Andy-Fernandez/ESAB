import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowUpRight,
  CalendarDays,
  ChevronRight,
  CircleHelp,
  ClipboardList,
  Download,
  Ellipsis,
  FileSpreadsheet,
  HardDrive,
  Info,
  LayoutGrid,
  List,
  Plus,
  Share2,
  Smartphone,
  Trash2,
  Upload,
  UserRound,
  Wrench,
} from 'lucide-react'
import { money, newOrder, shop, totals, type Order } from './model'
import { catalog, type Service } from './demo'
import {
  isSample,
  localExamples,
  loadLocal,
  nextNumber,
  removeOrders,
  saveOrder,
  saveServices,
} from './storage'
import { canInstall, install, installed, receiveFiles, subscribeToInstall } from './platform'
import { dateLabel, Modal, Confirm, plain, SearchBar } from './Common'
import { ImportModal, Templates } from './Exchange'
import { Catalog } from './Services'
import { Editor } from './Editor'
import { Vehicle } from './Vehicle'
import './style.css'

const nav = ['Órdenes', 'Servicios', 'Plantillas']
const urls = ['ordenes', 'servicios', 'plantillas']
const icons = [ClipboardList, Wrench, FileSpreadsheet]
const filters = ['Todas', 'En taller', 'Entregadas']
const localError = 'No se pudo guardar en el dispositivo. Descarga una copia en Excel antes de cerrar.'
const href = (o: Order, step = 0) => '#orden/' + o.id + '/' + step
const channel = 'BroadcastChannel' in window ? new BroadcastChannel('esab-' + location.pathname) : null

function App() {
  const [orders, setOrders] = useState<Order[]>([])
  const [services, setServices] = useState<Service[]>(catalog)
  const [ready, setReady] = useState(false)
  const [route, setRoute] = useState(location.hash)
  const [saveState, setSaveState] = useState('Guardado en este dispositivo')
  const [failure, setFailure] = useState('')
  const [installHelp, setInstallHelp] = useState(false)
  const canPromptInstall = useSyncExternalStore(subscribeToInstall, canInstall)
  const [installing, setInstalling] = useState(false)
  const [help, setHelp] = useState(false)
  const [isInstalled, setIsInstalled] = useState(installed)
  const [dialog, setDialog] = useState<{ source?: File | string; key: number }>()
  const receipt = useRef(0)
  function openImport(source?: File | string) {
    setDialog({ source, key: ++receipt.current })
  }
  const [selected, select] = useState<Order>()
  const [removing, setRemoving] = useState<Order[]>([])
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState(0)
  const [list, setList] = useState(false)
  const [part, id, tab] = route.slice(1).split('/')
  const order = part === 'orden' ? orders.find((o) => o.id === id) : undefined
  const active = Math.max(0, urls.indexOf(part))
  const step = [1, 2, 3].includes(Number(tab)) ? Number(tab) : 0
  const lastSave = useRef(0)
  const demos = orders.filter(isSample)
  const sorted = orders.slice().sort((a, b) => Number(a.demo) - Number(b.demo) || b.updatedAt - a.updatedAt)
  const matches = (o: Order, i: number) => !i || (i === 1 ? !o.deliveryDate : !!o.deliveryDate)
  const visible = sorted.filter(
    (o) =>
      matches(o, filter) &&
      [o.vehicle, o.client, o.plate, o.number].some((v) => plain(v).includes(plain(search))),
  )
  useEffect(() => {
    const sync = () => {
      setRoute(location.hash)
      window.scrollTo(0, 0)
    }
    const outage = () => setFailure('El modo sin conexión no está disponible. Mantén el acceso a internet.')
    const done = () => {
      setIsInstalled(true)
      setInstallHelp(false)
    }
    window.addEventListener('hashchange', sync)
    window.addEventListener('offline-unavailable', outage)
    window.addEventListener('appinstalled', done)
    const refresh = () =>
      loadLocal()
        .then((data) => {
          setOrders(data.orders)
          setServices(data.services)
        })
        .catch(() => setFailure(localError))
    void refresh().finally(() => {
      setReady(true)
      receiveFiles(openImport, () =>
        openImport(
          'No pudimos abrir el documento compartido. Selecciona un único Excel o CSV de hasta 2 MB.',
        ),
      )
    })
    if (channel) channel.onmessage = () => void refresh()
    return () => {
      window.removeEventListener('hashchange', sync)
      window.removeEventListener('offline-unavailable', outage)
      window.removeEventListener('appinstalled', done)
    }
  }, [])
  useEffect(() => {
    document.title = (order ? 'Orden ' + order.number : nav[active]) + ' · ESAB App'
  }, [active, order?.number])
  async function requestInstall() {
    setInstalling(true)
    const prompted = await install().catch(() => false)
    setInstalling(false)
    setInstallHelp(!prompted)
  }
  function write(o: Order) {
    const seq = ++lastSave.current
    const updated = { ...o, updatedAt: Date.now() }
    setOrders((rows) => [updated, ...rows.filter((item) => item.id !== updated.id)])
    setSaveState('Guardando…')
    void saveOrder(updated)
      .then(() => {
        if (lastSave.current === seq) {
          setSaveState('Guardado en este dispositivo')
          channel?.postMessage('orders')
        }
      })
      .catch(() => {
        setFailure(localError)
        setSaveState('Sin guardar')
      })
  }
  async function start(o: Order, replace?: string) {
    if (!o.number.trim()) {
      try {
        o = { ...o, number: await nextNumber(orders) }
      } catch {
        o = { ...o, number: String(Date.now()).slice(-6) }
        setFailure(localError)
      }
    }
    const next = { ...o, id: replace || o.id, demo: o.demo && /^DEMO-/i.test(o.number) }
    setFilter(0)
    setSearch('')
    write(next)
    setDialog(undefined)
    location.hash = href(next)
  }
  async function deleteSelection() {
    setRemoving([])
    try {
      const ids = await removeOrders(removing)
      setOrders((rows) => rows.filter((o) => !ids.includes(o.id)))
      if (ids.length < removing.length)
        setFailure('Una orden cambió en otra ventana. La conservamos para que puedas revisarla.')
      channel?.postMessage('removed')
    } catch {
      setFailure('No se pudo eliminar. Vuelve a intentarlo.')
    }
  }
  function editServices(items: Service[]) {
    setServices(items)
    void saveServices(items)
      .then(() => channel?.postMessage('services'))
      .catch(() => setFailure('No se guardó el catálogo. Revisa el almacenamiento del dispositivo.'))
  }
  function restoreDemos() {
    localExamples().reverse().forEach(write)
    setFilter(0)
    setSearch('')
    setHelp(false)
    location.hash = 'ordenes'
  }
  function go(n: number) {
    if (!order) return
    history.replaceState(null, '', href(order, n))
    setRoute(location.hash)
    window.scrollTo(0, 0)
  }
  if (!ready)
    return (
      <div className="loading" role="status">
        Abriendo ESAB…
      </div>
    )
  return (
    <>
      <header className="top">
        <div className="wrap bar">
          <a href="#ordenes" className="logo">
            <img alt="ESAB" width="144" height="48" src="./esab.jpg" />
          </a>
          <nav aria-label="Principal">
            {nav.map((label, i) => {
              const Icon = icons[i]
              return (
                <a key={label} href={'#' + urls[i]} aria-current={active === i ? 'page' : undefined}>
                  <Icon size={20} />
                  {label}
                </a>
              )
            })}
          </nav>
          <div className="tools">
            {!isInstalled && (
              <button className="install" disabled={installing} onClick={requestInstall}>
                <Download size={18} />
                {canPromptInstall || installing ? 'Instalar app' : 'Cómo instalar'}
              </button>
            )}
            <button className="icon" aria-label="Ayuda y datos del taller" onClick={() => setHelp(true)}>
              <CircleHelp size={23} />
            </button>
          </div>
        </div>
      </header>
      <main className={'wrap main' + (order ? ' editing' : '')}>
        {failure && (
          <p className="error banner" role="alert">
            {failure}
          </p>
        )}
        {order ? (
          <Editor
            key={order.id}
            order={order}
            services={services}
            change={(patch) =>
              write({
                ...order,
                ...patch,
                demo: order.demo && (patch.number === undefined || patch.number === order.number),
              })
            }
            step={step}
            go={go}
            saving={saveState}
          />
        ) : active === 1 ? (
          <Catalog services={services} save={editServices} />
        ) : active === 2 ? (
          <Templates open={() => openImport()} />
        ) : (
          <>
            <div className="intro">
              <div>
                <h1>Órdenes de trabajo</h1>
                <p className="local">
                  <HardDrive size={17} />
                  {failure ? 'Almacenamiento local' : 'Guardadas en este dispositivo'}
                </p>
              </div>
              <div className="buttons">
                <button className="secondary" onClick={() => openImport()}>
                  <Upload />
                  Importar
                </button>
                <button className="primary" onClick={() => void start(newOrder())}>
                  <Plus />
                  Nueva orden
                </button>
              </div>
            </div>
            <div className="toolbar home-tools">
              <SearchBar hint="Placa, cliente o vehículo" value={search} change={setSearch} />
              <div className="filters">
                {filters.map((label, i) => (
                  <button key={label} aria-pressed={i === filter} onClick={() => setFilter(i)}>
                    {label}
                    <span>{orders.filter((o) => matches(o, i)).length}</span>
                  </button>
                ))}
              </div>
              <div className="toggle">
                <button
                  className="icon"
                  aria-label="Ver tarjetas"
                  aria-pressed={!list}
                  onClick={() => setList(false)}
                >
                  <LayoutGrid size={19} />
                </button>
                <button
                  className="icon"
                  aria-label="Ver lista"
                  aria-pressed={list}
                  onClick={() => setList(true)}
                >
                  <List size={22} />
                </button>
              </div>
            </div>
            <div className={'cards' + (list ? ' list' : '')}>
              {visible.map((o) => (
                <article className="order-card" key={o.id}>
                  <div className="card-head">
                    <span className={'status' + (o.deliveryDate ? ' delivered' : '')}>
                      <i />
                      {o.deliveryDate ? 'Entregada' : 'En taller'}
                    </span>
                    <button
                      className="icon"
                      aria-label={'Opciones de orden ' + o.number}
                      onClick={() => select(o)}
                    >
                      <Ellipsis size={23} />
                    </button>
                  </div>
                  <a
                    className="card-link"
                    href={href(o)}
                    aria-label={'Abrir orden ' + o.number + ' ' + (o.vehicle || o.plate)}
                  >
                    <div className="art">
                      <Vehicle model={o.vehicle} color={o.color} />
                    </div>
                    <div className="card-body">
                      <div className="row name">
                        <h2>{o.vehicle || 'Vehículo sin datos'}</h2>
                        {o.plate && <b className="plate">{o.plate}</b>}
                      </div>
                      <p className="customer">
                        <UserRound size={17} />
                        {o.client || 'Sin cliente'}
                      </p>
                      <div className="row details">
                        <span>
                          {o.demo
                            ? 'Ejemplo ' + o.number.replace('DEMO-', '')
                            : 'OT ' + (o.number || 'sin número')}
                        </span>
                        <span>
                          <CalendarDays size={16} />
                          {dateLabel(o.date)}
                        </span>
                      </div>
                    </div>
                    <div className="row card-bottom">
                      <div>
                        <small>Total</small>
                        <b>{money(totals(o).total)}</b>
                      </div>
                      <span>
                        Abrir orden <ChevronRight size={18} />
                      </span>
                    </div>
                  </a>
                </article>
              ))}
            </div>
            {!visible.length && (
              <div className="empty stack">
                <ClipboardList size={36} />
                <h2>{!orders.length ? 'Crea tu primera orden' : 'No hay órdenes que coincidan'}</h2>
                {!orders.length ? (
                  <>
                    <p>Empieza con una orden nueva o importa un archivo del taller.</p>
                    <button className="text" onClick={restoreDemos}>
                      Cargar ejemplos
                    </button>
                  </>
                ) : (
                  <button
                    className="secondary"
                    onClick={() => {
                      setFilter(0)
                      setSearch('')
                    }}
                  >
                    Ver todas
                  </button>
                )}
              </div>
            )}
            {demos.length > 0 && !search && (
              <div className="demo-note">
                <Info size={19} />
                <span>Las órdenes de ejemplo se pueden editar para practicar.</span>
                <button className="text" onClick={() => setRemoving(demos)}>
                  Quitar ejemplos
                </button>
              </div>
            )}
          </>
        )}
      </main>
      {dialog && (
        <ImportModal
          key={dialog.key}
          orders={orders}
          source={dialog.source}
          close={() => setDialog(undefined)}
          accept={(o, id) => void start(o, id)}
        />
      )}
      {selected && (
        <Modal title={'Orden ' + selected.number} close={() => select(undefined)}>
          <div className="stack">
            <a className="secondary" onClick={() => select(undefined)} href={href(selected)}>
              <ClipboardList />
              Abrir orden
            </a>
            <a className="secondary" onClick={() => select(undefined)} href={href(selected, 3)}>
              <Share2 />
              Exportar o compartir
            </a>
            <button
              className="text danger"
              onClick={() => {
                setRemoving([selected])
                select(undefined)
              }}
            >
              <Trash2 />
              Eliminar orden
            </button>
          </div>
        </Modal>
      )}
      {removing.length > 0 && (
        <Confirm
          title={
            removing.length === 1
              ? '¿Eliminar la orden ' + removing[0].number + '?'
              : '¿Quitar las órdenes de ejemplo?'
          }
          ok="Eliminar"
          close={() => setRemoving([])}
          yes={deleteSelection}
        >
          {removing.length === 1
            ? 'Se perderán los datos y cambios locales de esta orden. Si necesitas una copia, expórtala antes de eliminarla.'
            : 'Se eliminarán las órdenes de ejemplo y sus cambios. Las demás órdenes se conservarán.'}
        </Confirm>
      )}
      {installHelp && (
        <Modal title="Instalar ESAB App" close={() => setInstallHelp(false)}>
          <div className="stack help">
            <h3>
              <Smartphone />
              Android
            </h3>
            {canPromptInstall || installing ? (
              <button className="primary" disabled={installing} onClick={requestInstall}>
                <Download size={18} /> Instalar app
              </button>
            ) : (
              <p>
                Abre esta página en una pestaña normal de Chrome. En el menú de tres puntos, toca «Añadir a
                pantalla de inicio» y elige «Instalar».
              </p>
            )}
            <h3>
              <Share2 />
              iPhone o iPad
            </h3>
            <p>
              En Safari, toca Compartir, selecciona «Añadir a pantalla de inicio» y confirma con Añadir.
            </p>
            <p>
              Desde la computadora, busca la opción de instalación en el menú de Chrome o Edge. Para
              instalarla usa una conexión segura.
            </p>
          </div>
        </Modal>
      )}
      {help && (
        <Modal title="Acerca de ESAB" close={() => setHelp(false)}>
          <div className="stack help">
            <h3>Órdenes en este dispositivo</h3>
            <p>
              La app guarda los cambios en este navegador. Quien use este perfil puede acceder a ellos. Si
              borras los datos del sitio, se perderán. Exporta el Excel para conservar tu trabajo o pasarlo
              a otro teléfono.
            </p>
            <a href="#plantillas" className="text link" onClick={() => setHelp(false)}>
              Usar WhatsApp o ChatGPT <ArrowUpRight />
            </a>
            <h3>Contacto del taller</h3>
            <p>
              {shop.address}
              <br />
              {shop.phones.join(' · ')}
            </p>
            {!demos.length && (
              <button className="secondary" onClick={restoreDemos}>
                Cargar ejemplos
              </button>
            )}
          </div>
        </Modal>
      )}
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
