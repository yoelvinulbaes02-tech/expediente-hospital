import { redirect } from 'next/navigation'

export default async function TurnosPendientesPage() {
  redirect('/dashboard/notificaciones')
}