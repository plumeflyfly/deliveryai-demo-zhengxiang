import { useTranslation } from 'react-i18next'
import { BellRing, CheckCircle2, Clock3, Droplets, GlassWater, Receipt, Soup, Utensils, XCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import type { ServiceRequest, ServiceRequestStatus } from '@/types'

const services = [
  { key: 'service.broth', icon: Soup },
  { key: 'service.drinks', icon: GlassWater },
  { key: 'service.utensils', icon: Utensils },
  { key: 'service.bill', icon: Receipt },
]

const statusMeta: Record<ServiceRequestStatus, { icon: typeof Clock3; className: string; label: string }> = {
  waiting: { icon: Clock3, className: 'text-amber-500', label: 'service.waiting' },
  responded: { icon: CheckCircle2, className: 'text-emerald-600', label: 'service.responded' },
  cancelled: { icon: XCircle, className: 'text-charcoal-500', label: 'service.cancelled' },
}

interface ServiceSheetProps {
  open: boolean
  requests: ServiceRequest[]
  onOpenChange: (value: boolean) => void
  onCall: (service: string) => void
  onCancel: (id: string) => void
}

export function ServiceSheet({ open, requests, onOpenChange, onCall, onCancel }: ServiceSheetProps) {
  const { t } = useTranslation()
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={t('service.title')}>
        <p className="mt-2 text-sm text-charcoal-500">{t('service.desc')}</p>
        <div className="mt-5 grid grid-cols-2 gap-3">
          {services.map(({ key, icon: Icon }) => (
            <button key={key} onClick={() => onCall(key)} className="rounded-2xl border border-charcoal-900/5 bg-white p-4 text-left shadow-sm transition hover:-translate-y-1 hover:border-chili-500/30 hover:shadow-card">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-chili-50 text-chili-500"><Icon size={20} /></span>
              <p className="mt-3 font-bold text-charcoal-900">{t(`${key}.name`)}</p><p className="mt-1 text-xs leading-5 text-charcoal-500">{t(`${key}.desc`)}</p>
            </button>
          ))}
        </div>
        <div className="mt-5 rounded-2xl bg-rice-100 p-4">
          <div className="flex items-center gap-2 font-bold text-charcoal-900"><BellRing size={17} className="text-amber-500" />{t('service.record')}</div>
          {!requests.length && <p className="mt-3 text-sm text-charcoal-500">{t('service.empty')}</p>}
          <div className="mt-3 space-y-2">
            {requests.slice().reverse().map((request) => {
              const meta = statusMeta[request.status]
              const StatusIcon = meta.icon
              return (
                <div key={request.id} className="rounded-xl bg-white p-3 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-charcoal-900">{request.type} <small className="ml-1 font-normal text-charcoal-500">{request.createdAt}</small></span>
                    <span className={`flex shrink-0 items-center gap-1 text-xs font-bold ${meta.className}`}><StatusIcon size={14} />{t(meta.label)}</span>
                  </div>
                  {request.status === 'waiting' && (
                    <div className="mt-2 flex items-center justify-end">
                      <Button variant="outline" size="sm" className="w-full sm:w-auto" aria-label={t('service.cancel_aria', { service: request.type })} onClick={() => onCancel(request.id)}>
                        <XCircle size={14} />{t('service.cancel_action')}
                      </Button>
                    </div>
                  )}
                  {request.status === 'cancelled' && request.cancelledAt && (
                    <div className="mt-2 flex items-center justify-end">
                      <span className="text-xs text-charcoal-500">{t('service.cancelled_at', { time: request.cancelledAt })}</span>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
        <Button variant="outline" className="mt-4 w-full" onClick={() => onCall('service.broth')}><Droplets size={17} />{t('service.one_click_broth')}</Button>
      </DialogContent>
    </Dialog>
  )
}
