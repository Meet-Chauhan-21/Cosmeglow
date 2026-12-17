const Order = require('../models/order.model');
const { applyDeliveryStatus } = require('../util/delivery.util');

/**
 * @desc    Handle Shiprocket Webhook
 * @route   POST /api/webhooks/shiprocket
 * @access  Public
 */
const handleShiprocketWebhook = async (req, res) => {
  try {
    const payload = req.body;
    console.log('Received Shiprocket Webhook:', JSON.stringify(payload, null, 2));

    const { awb, order_id, current_status, status_code } = payload;

    if (!awb && !order_id) {
      return res.status(400).json({ message: 'Missing awb or order_id in webhook payload.' });
    }

    // Try finding order by orderNumber (reference ID sent as order_id) or awbCode
    const order = await Order.findOne({
      $or: [
        { orderNumber: String(order_id) },
        { awbCode: String(awb) }
      ]
    });

    if (!order) {
      console.warn(`Order not found for Shiprocket Webhook (order_id: ${order_id}, awb: ${awb})`);
      // Return 200 to acknowledge receipt and prevent endless retries
      return res.status(200).json({ message: 'Order not found, but webhook received.' });
    }

    applyDeliveryStatus(order, current_status || payload.status || order.deliveryStatus, status_code);

    await order.save();
    console.log(`Successfully processed webhook for Order #${order.orderNumber}. Delivery status: ${order.deliveryStatus}, Order status: ${order.status}`);

    return res.status(200).json({ message: 'Webhook processed successfully' });
  } catch (error) {
    console.error('Shiprocket Webhook Handler Error:', error);
    // Return 500 so Shiprocket retries if it was a transient server error
    return res.status(500).json({ message: 'Internal server error processing webhook.' });
  }
};

module.exports = {
  handleShiprocketWebhook
};
