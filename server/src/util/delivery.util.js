/** "Delivered" only: not "Undelivered", "Out for Delivery" or "RTO Delivered" (sent back to the shop). */
const isDelivered = (status) => /^delivered\b/i.test(String(status || '').trim());

/** Current status text in Shiprocket's tracking answer. */
const readTrackingStatus = (trackingData = {}) =>
  trackingData.shipment_track?.[0]?.current_status || trackingData.track_status || trackingData.shipment_status;

/**
 * Update an order (without saving it) from a courier status.
 * A delivered order counts as paid, because cash on delivery is collected at the door.
 */
const applyDeliveryStatus = (order, status, statusCode) => {
  order.deliveryStatus = String(status);
  order.updatedShipmentAt = new Date();

  const text = order.deliveryStatus.toLowerCase();
  const code = Number(statusCode);

  if (isDelivered(text) || code === 7) {
    order.status = 'Confirmed';
    if (order.payment && order.payment.status !== 'Paid') {
      order.payment.status = 'Paid';
      order.payment.paidAt = new Date();
    }
  } else if (text.includes('cancel') || code === 10) {
    order.status = 'Cancelled';
  } else if (/transit|shipped|out for delivery|pickup/.test(text) || code === 6) {
    order.status = 'Confirmed';
  }
};

module.exports = { applyDeliveryStatus, readTrackingStatus };
