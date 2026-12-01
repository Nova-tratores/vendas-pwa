import { useEffect, lazy, Suspense } from 'react'
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { telaMudou } from './lib/usoColetor'
import Layout from './components/Layout'
import { estaEmbutido } from './lib/embed'
import Login from './pages/Login'
import ResetPassword from './pages/ResetPassword'
import Clientes from './pages/Clientes'
import Propriedades from './pages/Propriedades'
import Pessoas from './pages/Pessoas'
import Maquinas from './pages/Maquinas'
import Visitas from './pages/Visitas'
import Negocios from './pages/Negocios'
import Dashboard from './pages/Dashboard'
import Catalogo from './pages/Catalogo'
import CatalogoDetalhe from './pages/CatalogoDetalhe'
import CatalogoComparativo from './pages/CatalogoComparativo'
import Showroom from './pages/Showroom'
import Agenda from './pages/Agenda'
import PedidosProposta from './pages/PedidosProposta'
import MapaClientes from './pages/MapaClientes'
import MinhaRota from './pages/MinhaRota'
import PerfilTeste from './pages/PerfilTeste'
import VisitasMapa from './pages/VisitasMapa'
import VisitasCliente from './pages/VisitasCliente'
import ChamadoVeicular from './pages/ChamadoVeicular'
import ChecklistVeiculo from './pages/ChecklistVeiculo'
import Notificacoes from './pages/Notificacoes'
import CompletarVisita from './pages/CompletarVisita'
import Garagem from './pages/Garagem'
import MeuTerritorio from './pages/MeuTerritorio'
import ParadasCarro from './pages/ParadasCarro'
import SupervisorTerritorio from './supervisor/SupervisorTerritorio'
import SupervisorMissoes from './supervisor/SupervisorMissoes'
import SupervisorQuests from './supervisor/SupervisorQuests'
import SupervisorVinculoOmie from './supervisor/SupervisorVinculoOmie'
import Quests from './pages/Quests'
import ResumoSemana from './pages/ResumoSemana'
import Perfil from './pages/Perfil'
import Menu from './pages/Menu'
import ContatosTipo from './pages/ContatosTipo'
const Consorcio = lazy(() => import('./pages/Consorcio'))
const IVLayout = lazy(() => import('./pages/iv/IVLayout'))
const IVNoticias = lazy(() => import('./pages/iv/Noticias'))
const IVOportunidades = lazy(() => import('./pages/iv/Oportunidades'))
const IVProspeccao = lazy(() => import('./pages/iv/Prospeccao'))
const IVRetorno = lazy(() => import('./pages/iv/Retorno'))
const IVCalculadora = lazy(() => import('./pages/iv/Calculadora'))
const IVIndicacoes = lazy(() => import('./pages/iv/Indicacoes'))
const IVConcorrencia = lazy(() => import('./pages/iv/Concorrencia'))
const IVMunicipios = lazy(() => import('./pages/iv/Municipios'))
const IVEmpresas = lazy(() => import('./pages/iv/Empresas'))
const IVEquipe = lazy(() => import('./pages/iv/Equipe'))
const IVCliente = lazy(() => import('./pages/iv/Cliente'))

// Supervisor
import SupervisorLogin from './supervisor/SupervisorLogin'
import SupervisorLayout from './supervisor/SupervisorLayout'
import SupervisorOverview from './supervisor/SupervisorOverview'
import SupervisorVendedores from './supervisor/SupervisorVendedores'
import SupervisorEvolucao from './supervisor/SupervisorEvolucao'
import SupervisorVisitas from './supervisor/SupervisorVisitas'
import SupervisorCompletude from './supervisor/SupervisorCompletude'
import SupervisorPosVendas from './supervisor/SupervisorPosVendas'
import SupervisorAlertas from './supervisor/SupervisorAlertas'
import SupervisorProdutos from './supervisor/SupervisorProdutos'
import SupervisorCatalogo from './supervisor/SupervisorCatalogo'
import SupervisorConfig from './supervisor/SupervisorConfig'
import SupervisorMapa from './supervisor/SupervisorMapa'
import SupervisorClientes from './supervisor/SupervisorClientes'
import SupervisorCidades from './supervisor/SupervisorCidades'
import SupervisorNotificacoes from './supervisor/SupervisorNotificacoes'
import SupervisorSemana from './supervisor/SupervisorSemana'
import SupervisorPropostas from './supervisor/SupervisorPropostas'
import SupervisorCompartilhamentos from './supervisor/SupervisorCompartilhamentos'
import SupervisorMaisVendidas from './supervisor/SupervisorMaisVendidas'
import SupervisorLog from './supervisor/SupervisorLog'
import SupervisorHistorico from './supervisor/SupervisorHistorico'
import SupervisorInfra from './supervisor/SupervisorInfra'

function ProtectedRoute({ children }) {
  const vendedor = localStorage.getItem('vendedor')
  if (!vendedor) return <Navigate to="/login" replace />
  return children
}

function SupervisorRoute({ children }) {
  // Embutido no portal: o SupervisorLayout busca a sessão no portal e confere o supervisor.
  if (estaEmbutido()) return children
  const supervisor = localStorage.getItem('supervisor')
  if (!supervisor) return <Navigate to="/supervisor/login" replace />
  return children
}

// Rotas só de admin: gestor é redirecionado pro início do painel (bloqueia URL direta).
function AdminRoute({ children }) {
  const sup = JSON.parse(localStorage.getItem('supervisor') || '{}')
  if ((sup.tipo || 'admin') !== 'admin') return <Navigate to="/supervisor" replace />
  return children
}

// Showroom em tela cheia (kiosk): fora do Layout, aceita vendedor OU supervisor logado.
function ShowroomRoute({ children }) {
  const logado = localStorage.getItem('vendedor') || localStorage.getItem('supervisor')
  if (!logado) return <Navigate to="/login" replace />
  return children
}

// O React Router não reseta o scroll da janela ao trocar de rota — o vendedor
// chegava na aba nova já rolada pro meio e a tela parecia travada/vazia.
function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
    document.querySelector('main')?.scrollTo(0, 0)
    telaMudou(pathname)
  }, [pathname])
  return null
}

export default function App() {
  return (
    <>
    <ScrollToTop />
    <Routes>
      {/* Vendedor */}
      <Route path="/login" element={<Login />} />
      <Route path="/reset-password" element={<ResetPassword />} />

      {/* Showroom / TV (tela cheia, sem o chrome do Layout) */}
      <Route
        path="/showroom"
        element={
          <ShowroomRoute>
            <Showroom />
          </ShowroomRoute>
        }
      />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="clientes" element={<Clientes />} />
        <Route path="propriedades/:clienteId" element={<Propriedades />} />
        <Route path="pessoas/:propriedadeId" element={<Pessoas />} />
        <Route path="maquinas/:propriedadeId" element={<Maquinas />} />
        <Route path="visitas" element={<Visitas />} />
        <Route path="visitas/mapa" element={<VisitasMapa />} />
        <Route path="completar-visita/:id" element={<CompletarVisita />} />
        <Route path="garagem" element={<Garagem />} />
        <Route path="quests" element={<Quests />} />
        <Route path="quests/:id" element={<Quests />} />
        <Route path="territorio" element={<MeuTerritorio />} />
        <Route path="paradas" element={<ParadasCarro />} />
        <Route path="resumo-semana" element={<ResumoSemana />} />
        <Route path="historico-visitas/:propriedadeId" element={<VisitasCliente />} />
        <Route path="chamado-veicular" element={<ChamadoVeicular />} />
        <Route path="checklist-veiculo" element={<ChecklistVeiculo />} />
        <Route path="notificacoes" element={<Notificacoes />} />
        <Route path="negocios" element={<Negocios />} />
        <Route path="catalogo" element={<Catalogo />} />
        <Route path="catalogo/:id" element={<CatalogoDetalhe />} />
        <Route path="comparativo" element={<CatalogoComparativo />} />
        <Route path="agenda" element={<Agenda />} />
        <Route path="pedidos-proposta" element={<PedidosProposta />} />
        <Route path="mapa" element={<MapaClientes />} />
        <Route path="rota" element={<MinhaRota />} />
        <Route path="perfil-teste" element={<PerfilTeste />} />
        <Route path="perfil" element={<Perfil />} />
        <Route path="menu" element={<Menu />} />
        <Route path="menu/:tipo" element={<ContatosTipo />} />
        <Route path="consorcio" element={<Suspense fallback={<div className="py-16 text-center text-sm text-slate-400">Carregando…</div>}><Consorcio /></Suspense>} />
        {/* Inteligência de Vendas (mesmas telas do Portal) — abas em lib/iv/telas.js */}
        <Route path="inteligencia" element={<Suspense fallback={<div className="py-16 text-center text-sm text-slate-400">Carregando…</div>}><IVLayout /></Suspense>}>
          <Route index element={<Navigate to="retorno" replace />} />
          <Route path="noticias" element={<IVNoticias />} />
          <Route path="oportunidades" element={<IVOportunidades />} />
          <Route path="prospeccao" element={<IVProspeccao />} />
          <Route path="retorno" element={<IVRetorno />} />
          <Route path="calculadora" element={<IVCalculadora />} />
          <Route path="indicacoes" element={<IVIndicacoes />} />
          <Route path="concorrencia" element={<IVConcorrencia />} />
          <Route path="municipios" element={<IVMunicipios />} />
          <Route path="empresas" element={<IVEmpresas />} />
          <Route path="equipe" element={<IVEquipe />} />
          <Route path="cliente/:id" element={<IVCliente />} />
        </Route>
      </Route>

      {/* Supervisor */}
      <Route path="/supervisor/login" element={<SupervisorLogin />} />
      <Route
        path="/supervisor"
        element={
          <SupervisorRoute>
            <SupervisorLayout />
          </SupervisorRoute>
        }
      >
        <Route index element={<SupervisorOverview />} />
        <Route path="vendedores" element={<SupervisorVendedores />} />
        <Route path="clientes" element={<SupervisorClientes />} />
        <Route path="cidades" element={<SupervisorCidades />} />
        <Route path="notificacoes" element={<SupervisorNotificacoes />} />
        <Route path="evolucao" element={<SupervisorEvolucao />} />
        <Route path="historico" element={<SupervisorHistorico />} />
        <Route path="visitas" element={<SupervisorVisitas />} />
        <Route path="completude" element={<SupervisorCompletude />} />
        <Route path="territorio" element={<SupervisorTerritorio />} />
        <Route path="missoes" element={<SupervisorMissoes />} />
        <Route path="quests" element={<SupervisorQuests />} />
        <Route path="vinculo-omie" element={<SupervisorVinculoOmie />} />
        <Route path="semana" element={<SupervisorSemana />} />
        <Route path="propostas" element={<SupervisorPropostas />} />
        <Route path="pos-vendas" element={<SupervisorPosVendas />} />
        <Route path="alertas" element={<SupervisorAlertas />} />
        <Route path="catalogo" element={<Catalogo />} />
        <Route path="catalogo/:id" element={<CatalogoDetalhe />} />
        <Route path="comparativo" element={<CatalogoComparativo />} />
        <Route path="catalogo-admin" element={<AdminRoute><SupervisorCatalogo /></AdminRoute>} />
        <Route path="mais-vendidas" element={<SupervisorMaisVendidas />} />
        <Route path="log" element={<SupervisorLog />} />
        <Route path="produtos" element={<AdminRoute><SupervisorProdutos /></AdminRoute>} />
        <Route path="compartilhamentos" element={<SupervisorCompartilhamentos />} />
        <Route path="config" element={<AdminRoute><SupervisorConfig /></AdminRoute>} />
        <Route path="infra" element={<AdminRoute><SupervisorInfra /></AdminRoute>} />
        <Route path="mapa" element={<SupervisorMapa />} />
      </Route>
    </Routes>
    </>
  )
}
