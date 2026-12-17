import React, { useEffect, useState } from 'react';
import { Download, Printer, ExternalLink } from 'lucide-react';
import { useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { jsPDF } from 'jspdf';
import AdminLayout from '../../components/admin/AdminLayout';
import BackLink from '../../components/admin/BackLink';
import Card from '../../components/admin/Card';
import Button from '../../components/admin/Button';
import { buttonClass } from '../../components/admin/buttonStyles';
import DetailList from '../../components/admin/DetailList';
import StatusBadge from '../../components/admin/StatusBadge';
import OrderStatusSelect from '../../components/admin/OrderStatusSelect';
import ConfirmDialog from '../../components/admin/ConfirmDialog';
import { PageLoading, PageMessage } from '../../components/admin/PageState';
import { useAuth } from '../../context/AuthContext';
import { useStore } from '../../context/StoreContext';
import { API_BASE_URL } from '../../config';
import { drawInvoiceLogo, loadInvoiceLogo } from '../../util/invoice.util';
import { formatDate, formatPrice } from '../../util/format.util';

const paymentMethodLabels: Record<string, string> = {
  razorpay: 'Online (Razorpay)',
  card: 'Online card',
  cod: 'Cash on delivery',
};

const paymentMethodLabel = (method?: string) => paymentMethodLabels[method || ''] || 'Not known';

const DELIVERY_STEPS = [
  'Placed',
  'Shipment created',
  'AWB generated',
  'Pickup scheduled',
  'In transit',
  'Out for delivery',
  'Delivered',
];

/** The steps of a shipment and how far this order has come. */
const getDeliveryProgress = (order: any): { steps: string[]; current: number } => {
  if (order.status === 'Cancelled') return { steps: ['Placed', 'Cancelled'], current: 1 };

  const status = String(order.deliveryStatus || '').toLowerCase();
  if (status.includes('rto')) return { steps: [...DELIVERY_STEPS.slice(0, 6), 'Returned to shop'], current: 6 };

  let current = 0;
  if (/^delivered\b/.test(status)) current = 6;
  else if (/out.for.delivery|undelivered/.test(status)) current = 5;
  else if (/transit|shipped/.test(status)) current = 4;
  else if (order.pickupScheduled) current = 3;
  else if (order.awbCode) current = 2;
  else if (order.shipmentCreated) current = 1;
  return { steps: DELIVERY_STEPS, current };
};

const OrderView: React.FC = () => {
  const { id } = useParams();
  const { accessToken } = useAuth();
  const { settings } = useStore();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [order, setOrder] = useState<any | null>(null);
  const [status, setStatus] = useState('Pending');

  // Shiprocket integration states
  const [loadingCouriers, setLoadingCouriers] = useState(false);
  const [couriers, setCouriers] = useState<any[]>([]);
  const [recommendedCourierId, setRecommendedCourierId] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);

  /** The answers of the API leave out the customer's details, so keep the ones already loaded. */
  const updateOrder = (updated: any) =>
    setOrder((prev: any) => ({ ...updated, user: prev?.user ?? updated.user }));

  const fetchCouriers = async () => {
    if (!id || !accessToken) return;
    setLoadingCouriers(true);
    try {
      const response = await fetch(`${API_BASE_URL}/admin/orders/${id}/couriers`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (response.ok) {
        const data = await response.json();
        setCouriers(data.couriers || []);
        setRecommendedCourierId(data.recommendedCourierId || null);
      }
    } catch (error) {
      console.error('Error fetching couriers:', error);
    } finally {
      setLoadingCouriers(false);
    }
  };

  const handleShipmentAction = async (action: string, bodyData: any = {}) => {
    if (!id || !accessToken) return;
    setActionLoading(action);
    try {
      const response = await fetch(`${API_BASE_URL}/admin/orders/${id}/${action}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify(bodyData),
      });

      const data = await response.json();
      if (response.ok) {
        updateOrder(data.order);
        setStatus(data.order.status);
        toast.success(data.message || 'Done');
      } else {
        toast.error(data.message || 'Action failed');
      }
    } catch (error: any) {
      console.error(`Error during ${action}:`, error);
      toast.error(error.message || 'Action failed');
    } finally {
      setActionLoading(null);
    }
  };

  const handleDownloadInvoice = async (orderData: any) => {
    try {
      const doc = new jsPDF();
      const primaryColor = settings?.themeColor || '#581C87';
      const hexToRgb = (hex: string) => {
        const shorthandRegex = /^#?([a-f\d])([a-f\d])([a-f\d])$/i;
        const fullHex = hex.replace(shorthandRegex, (_, r, g, b) => r + r + g + g + b + b);
        const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(fullHex);
        return result ? {
          r: parseInt(result[1], 16),
          g: parseInt(result[2], 16),
          b: parseInt(result[3], 16)
        } : { r: 88, g: 28, b: 135 };
      };
      
      const rgb = hexToRgb(primaryColor);

      const generatePdf = (logo: HTMLCanvasElement | null) => {
        if (logo) {
          drawInvoiceLogo(doc, logo);
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(22);
          doc.setTextColor(rgb.r, rgb.g, rgb.b);
          doc.text(settings?.shopName || 'CosmeGlow', 29, 20);
          
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(9);
          doc.setTextColor(100, 116, 139);
          doc.text('Premium Botanical Skincare', 29, 25);
        } else {
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(22);
          doc.setTextColor(rgb.r, rgb.g, rgb.b);
          doc.text(settings?.shopName || 'CosmeGlow', 14, 20);
          
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(9);
          doc.setTextColor(100, 116, 139);
          doc.text('Premium Botanical Skincare', 14, 25);
        }

        doc.setDrawColor(226, 232, 240);
        doc.setLineWidth(0.5);
        doc.line(14, 30, 196, 30);
        
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(71, 85, 105);
        doc.text('Seller Details:', 14, 38);
        
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(100, 116, 139);

        // Word wrap seller address dynamically to prevent overlap
        const addressText = `Address: ${settings?.address || 'India'}`;
        const splitAddress = doc.splitTextToSize(addressText, 95);

        doc.text(`Shop: ${settings?.shopName || 'CosmeGlow Skincare'}`, 14, 44);
        doc.text(`GST: ${settings?.gstNumber || '24AAAAA0000A1Z5'}`, 14, 49);
        doc.text(`Email: ${settings?.email || 'support@cosmeglow.com'}`, 14, 54);
        doc.text(splitAddress, 14, 59);
        
        doc.setFont('helvetica', 'bold');
        doc.text('Invoice Details:', 120, 38);
        
        doc.setFont('helvetica', 'normal');
        doc.text([
          `Invoice No: INV-${orderData.orderNumber}`,
          `Order Date: ${orderData.createdAt ? new Date(orderData.createdAt).toLocaleDateString() : 'N/A'}`,
          `Payment Method: ${paymentMethodLabel(orderData.payment?.method)}`,
          `Payment Status: ${orderData.payment?.status?.toUpperCase() || 'PENDING'}`
        ], 120, 44);
        
        // Compute startY dynamically based on wrapped address length
        const addressLinesCount = splitAddress.length || 1;
        const startY = Math.max(72, 59 + (addressLinesCount * 4.5) + 6);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(71, 85, 105);
        doc.text('Bill To / Ship To:', 14, startY);
        
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(100, 116, 139);
        const addr = orderData.shippingAddress;
        doc.text([
          `Recipient: ${addr?.name || orderData.user?.name || 'Customer'}`,
          `Phone: ${addr?.phone || 'N/A'}`,
          `Address: ${addr?.street || ''}, ${addr?.district || ''}, ${addr?.state || ''}, ${addr?.country || ''} - ${addr?.zip || ''}`
        ], 14, startY + 6);
        
        const tableY = startY + 28;
        doc.setFillColor(rgb.r, rgb.g, rgb.b);
        doc.rect(14, tableY, 182, 8, 'F');
        
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9);
        doc.setTextColor(255, 255, 255);
        doc.text('Product Details', 18, tableY + 5.5);
        doc.text('Size', 110, tableY + 5.5);
        doc.text('Qty', 135, tableY + 5.5);
        doc.text('Price', 155, tableY + 5.5);
        doc.text('Total', 178, tableY + 5.5);
        
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(71, 85, 105);
        
        orderData.items.forEach((item: any, index: number) => {
          const itemY = tableY + 8 + (index * 9);
          if (index % 2 === 0) {
            doc.setFillColor(248, 250, 252);
            doc.rect(14, itemY, 182, 9, 'F');
          }
          
          doc.text(item.name || 'N/A', 18, itemY + 6);
          doc.text(item.selectedSize || '50ml', 110, itemY + 6);
          doc.text(String(item.quantity), 135, itemY + 6);
          doc.text(`INR ${item.price.toFixed(2)}`, 155, itemY + 6);
          doc.text(`INR ${(item.price * item.quantity).toFixed(2)}`, 178, itemY + 6);
        });
        
        const itemsCount = orderData.items.length;
        const summaryY = tableY + 12 + (itemsCount * 9);
        
        doc.setDrawColor(241, 245, 249);
        doc.line(14, summaryY, 196, summaryY);
        
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(100, 116, 139);
        
        doc.text('Subtotal:', 140, summaryY + 8);
        doc.text(`INR ${orderData.totals.subtotal.toFixed(2)}`, 178, summaryY + 8);
        
        doc.text('Shipping:', 140, summaryY + 14);
        doc.text(`INR ${orderData.totals.shipping.toFixed(2)}`, 178, summaryY + 14);
        
        doc.text('Tax (GST):', 140, summaryY + 20);
        doc.text(`INR ${orderData.totals.tax.toFixed(2)}`, 178, summaryY + 20);
        
        doc.setDrawColor(rgb.r, rgb.g, rgb.b);
        doc.line(135, summaryY + 24, 196, summaryY + 24);
        
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(rgb.r, rgb.g, rgb.b);
        doc.text('Grand Total:', 140, summaryY + 30);
        doc.text(`INR ${orderData.totals.total.toFixed(2)}`, 178, summaryY + 30);
        
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(rgb.r, rgb.g, rgb.b);
        doc.text('Thank you for choosing CosmeGlow!', 14, summaryY + 45);
        
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(148, 163, 184);
        doc.text('This is a computer generated invoice and does not require physical signature.', 14, summaryY + 50);
        
        doc.save(`Invoice_${orderData.orderNumber}.pdf`);
        toast.success('Invoice downloaded successfully.');
      };

      generatePdf(await loadInvoiceLogo(settings?.logo));
    } catch (pdfError) {
      console.error('Invoice PDF Generation Error:', pdfError);
      toast.error('Failed to generate PDF invoice.');
    }
  };

  useEffect(() => {
    if (!id || !accessToken) return;

    const loadOrder = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/admin/orders/${id}`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });

        if (response.ok) {
          const data = await response.json();
          setOrder(data.order);
          setStatus(data.order.status);
        }
      } catch (error) {
        console.error('Error loading order:', error);
      } finally {
        setLoading(false);
      }
    };

    loadOrder();
  }, [id, accessToken]);

  useEffect(() => {
    if (order && order.shipmentCreated && !order.awbCode && couriers.length === 0 && !loadingCouriers) {
      fetchCouriers();
    }
  }, [order]);

  const handleStatusSave = async () => {
    if (!id || !accessToken) return;

    setSaving(true);
    try {
      const response = await fetch(`${API_BASE_URL}/admin/orders/${id}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ status }),
      });

      if (response.ok) {
        const data = await response.json();
        updateOrder(data.order);
        toast.success('Order status saved');
      } else {
        const data = await response.json();
        toast.error(data.message || 'Failed to update order status');
      }
    } catch (error) {
      console.error('Error saving order status:', error);
      toast.error('Failed to update order status');
    } finally {
      setSaving(false);
    }
  };

  if (loading || !order) {
    return (
      <AdminLayout title="Order">
        <BackLink to="/admin/orders">Orders</BackLink>
        {loading ? <PageLoading /> : <PageMessage>This order does not exist or has been deleted.</PageMessage>}
      </AdminLayout>
    );
  }

  const address = order.shippingAddress || {};
  const payment = order.payment || {};
  const isPaid = String(payment.status).toLowerCase() === 'paid';
  const progress = getDeliveryProgress(order);

  const shipmentButton = (action: string, label: string, variant: 'primary' | 'secondary' = 'secondary') => (
    <Button
      variant={variant}
      onClick={() => handleShipmentAction(action)}
      loading={actionLoading === action}
      disabled={actionLoading !== null}
    >
      {label}
    </Button>
  );

  return (
    <AdminLayout title={`Order ${order.orderNumber}`}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 mb-4 sm:mb-6">
        <BackLink to="/admin/orders" className="">
          Orders
        </BackLink>
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-40">
            <OrderStatusSelect value={status} onChange={setStatus} disabled={saving} />
          </div>
          <Button onClick={handleStatusSave} loading={saving} disabled={status === order.status}>
            Save
          </Button>
          <Button variant="secondary" icon={Download} onClick={() => handleDownloadInvoice(order)}>
            Invoice
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6 items-start">
        <div className="lg:col-span-2 space-y-4 sm:space-y-6 min-w-0">
          <Card title="Items" bodyClassName="">
            <ul className="divide-y divide-slate-100">
              {order.items?.map((item: any) => (
                <li
                  key={`${item.productId}-${item.selectedSize}`}
                  className="flex items-center justify-between gap-4 px-4 sm:px-5 py-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900">{item.name}</p>
                    <p className="text-xs text-slate-500">
                      {item.selectedSize} · {item.quantity} × {formatPrice(item.price)}
                    </p>
                  </div>
                  <span className="text-slate-900 whitespace-nowrap">{formatPrice(item.price * item.quantity)}</span>
                </li>
              ))}
            </ul>
            <div className="px-4 sm:px-5 py-4 border-t border-slate-200 space-y-2.5">
              <DetailList
                rows={[
                  ['Subtotal', formatPrice(order.totals?.subtotal)],
                  ['Shipping', formatPrice(order.totals?.shipping)],
                  ['Tax', formatPrice(order.totals?.tax)],
                ]}
              />
              <div className="flex justify-between text-sm font-semibold text-slate-900">
                <span>Total</span>
                <span>{formatPrice(order.totals?.total)}</span>
              </div>
            </div>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 items-start">
            <Card title="Customer">
              <DetailList
                rows={[
                  ['Name', order.user?.name || address.name || 'Guest'],
                  ['Email', order.user?.email],
                  ['Phone', order.user?.phone || address.phone],
                  ['Ordered on', `${formatDate(order.createdAt)}, ${new Date(order.createdAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}`],
                ]}
              />
            </Card>

            <Card title="Shipping address">
              <address className="not-italic text-sm text-slate-700 space-y-0.5">
                <p className="font-medium text-slate-900">{address.name}</p>
                <p className="text-slate-700">{address.street}</p>
                <p className="text-slate-700">
                  {address.district}, {address.state} {address.zip}
                </p>
                <p className="text-slate-700">{address.country}</p>
                <p className="text-slate-700">{address.phone}</p>
              </address>
            </Card>
          </div>

          <Card title="Payment">
            <DetailList
              rows={[
                ['Method', paymentMethodLabel(payment.method)],
                ['Status', <StatusBadge key="status" status={payment.status || 'Pending'} />],
                [isPaid ? 'Amount paid' : 'Amount to collect', formatPrice(payment.amount || order.totals?.total)],
                ['Paid on', payment.paidAt && formatDate(payment.paidAt)],
                ['Transaction ID', payment.transactionId || payment.razorpayPaymentId],
              ]}
            />
          </Card>
        </div>

        <Card title="Delivery (Shiprocket)">
          <div className="space-y-5">
            <DetailList
              rows={[
                ['Status', <StatusBadge key="status" status={order.deliveryStatus || 'Not created'} />],
                ['Courier', order.awbCode && (order.courierName || 'Shiprocket')],
                ['AWB code', order.awbCode],
                ['Shipment ID', order.shipmentCreated && order.shipmentId],
              ]}
            />

            {order.shipmentCreated && (
              <ol className="relative space-y-3 pl-5 before:absolute before:left-[5px] before:top-2 before:bottom-2 before:w-px before:bg-slate-200">
                {progress.steps.map((step, i) => (
                  <li
                    key={step}
                    aria-current={i === progress.current ? 'step' : undefined}
                    className={`relative text-sm ${
                      i === progress.current
                        ? 'font-medium text-slate-900'
                        : i < progress.current
                          ? 'text-slate-700'
                          : 'text-slate-500'
                    }`}
                  >
                    <span
                      className={`absolute -left-5 top-1 w-[11px] h-[11px] rounded-full border-2 ${
                        i <= progress.current ? 'bg-slate-900 border-slate-900' : 'bg-white border-slate-300'
                      }`}
                    />
                    {step}
                  </li>
                ))}
              </ol>
            )}

            {order.shipmentCreated && !order.awbCode && (
              <div className="space-y-3 border-t border-slate-100 pt-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium text-slate-900">Choose a courier</p>
                  {couriers.length > 0 && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => handleShipmentAction('generate-awb')}
                      loading={actionLoading === 'generate-awb'}
                      disabled={actionLoading !== null}
                    >
                      Use recommended
                    </Button>
                  )}
                </div>

                {loadingCouriers ? (
                  <p className="py-4 text-center text-sm text-slate-500">Loading courier rates...</p>
                ) : couriers.length === 0 ? (
                  <div className="py-4 text-center space-y-2">
                    <p className="text-sm text-slate-500">No couriers found for this address.</p>
                    <Button size="sm" variant="secondary" onClick={fetchCouriers}>
                      Try again
                    </Button>
                  </div>
                ) : (
                  <ul className="max-h-72 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-lg">
                    {couriers.map((courier: any) => {
                      const courierId = courier.courier_id || courier.courier_company_id;
                      const isRecommended =
                        recommendedCourierId && String(recommendedCourierId) === String(courierId);
                      return (
                        <li key={courierId} className="flex items-center justify-between gap-3 px-3 py-2.5">
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-slate-900">{courier.courier_name}</p>
                            <p className="text-xs text-slate-500">
                              {formatPrice(courier.rate || courier.total_charges)} ·{' '}
                              {courier.etd || courier.estimated_delivery_days || 'No date'}
                              {courier.rating !== undefined && ` · ${Number(courier.rating).toFixed(1)} rating`}
                            </p>
                            {isRecommended && <p className="text-xs text-emerald-700">Recommended</p>}
                          </div>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => handleShipmentAction('generate-awb', { courierId })}
                            disabled={actionLoading !== null}
                          >
                            Select
                          </Button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}

            <div className="flex flex-col gap-2">
              {!order.shipmentCreated ? (
                shipmentButton('create-shipment', 'Create shipment', 'primary')
              ) : (
                <>
                  {order.awbCode &&
                    !order.pickupScheduled &&
                    shipmentButton('schedule-pickup', 'Schedule pickup', 'primary')}
                  {order.awbCode && shipmentButton('refresh-status', 'Refresh status')}
                  {order.trackingUrl && order.awbCode && (
                    <a href={order.trackingUrl} target="_blank" rel="noreferrer" className={buttonClass('secondary')}>
                      <ExternalLink size={16} /> Track shipment
                    </a>
                  )}
                  {order.labelUrl ? (
                    <a href={order.labelUrl} target="_blank" rel="noreferrer" className={buttonClass('secondary')}>
                      <Printer size={16} /> Print label
                    </a>
                  ) : (
                    order.awbCode && shipmentButton('generate-label', 'Generate label')
                  )}
                  {order.awbCode &&
                    !order.manifestGenerated &&
                    shipmentButton('generate-manifest', 'Generate manifest')}
                  {order.invoiceUrl ? (
                    <a href={order.invoiceUrl} target="_blank" rel="noreferrer" className={buttonClass('secondary')}>
                      <Printer size={16} /> Print Shiprocket invoice
                    </a>
                  ) : (
                    shipmentButton('generate-invoice', 'Generate Shiprocket invoice')
                  )}
                  <Button
                    variant="danger-outline"
                    onClick={() => setConfirmCancel(true)}
                    disabled={actionLoading !== null}
                  >
                    Cancel shipment
                  </Button>
                </>
              )}
            </div>
          </div>
        </Card>
      </div>

      <ConfirmDialog
        open={confirmCancel}
        title="Cancel shipment"
        message={`Cancel the Shiprocket shipment of order ${order.orderNumber}?`}
        confirmLabel="Cancel shipment"
        loading={actionLoading === 'cancel-shipment'}
        onConfirm={async () => {
          await handleShipmentAction('cancel-shipment');
          setConfirmCancel(false);
        }}
        onCancel={() => setConfirmCancel(false)}
      />
    </AdminLayout>
  );
};

export default OrderView;
