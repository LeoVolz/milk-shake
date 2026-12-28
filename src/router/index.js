import { createRouter, createWebHistory } from 'vue-router'

export const routes = [
  { path: '/', name: 'dashboard', meta: { label: 'Dashboard', icon: 'LayoutDashboard' }, component: () => import('../views/DashboardView.vue') },
  { path: '/produtos', name: 'produtos', meta: { label: 'Produtos', icon: 'IceCreamCone' }, component: () => import('../views/ProdutosView.vue') },
  { path: '/pdv', name: 'pdv', meta: { label: 'PDV Rápido', icon: 'ShoppingCart' }, component: () => import('../views/PdvView.vue') },
  { path: '/relatorios', name: 'relatorios', meta: { label: 'Relatórios', icon: 'BarChart3' }, component: () => import('../views/RelatoriosView.vue') },
]

export default createRouter({ history: createWebHistory(), routes })