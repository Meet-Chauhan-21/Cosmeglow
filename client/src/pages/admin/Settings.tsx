import React, { useState, useEffect } from 'react';
import { toast } from 'sonner';
import AdminLayout from '../../components/admin/AdminLayout';
import Card from '../../components/admin/Card';
import Button from '../../components/admin/Button';
import Field from '../../components/admin/Field';
import UploadButton from '../../components/admin/UploadButton';
import ToggleRow from '../../components/admin/ToggleRow';
import SaveBar from '../../components/admin/SaveBar';
import { PageLoading, PageMessage } from '../../components/admin/PageState';
import { useAuth } from '../../context/AuthContext';
import { useStore } from '../../context/StoreContext';
import { API_BASE_URL } from '../../config';
import StoreLogo from '../../components/common/StoreLogo';

const PRESET_COLORS = [
  { name: 'Deep purple', value: '#581C87' },
  { name: 'Green', value: '#16A34A' },
  { name: 'Coffee brown', value: '#6F4E37' },
  { name: 'Sky blue', value: '#0284C7' },
  { name: 'Amber orange', value: '#D97706' },
  { name: 'Rose red', value: '#E11D48' }
];

const isHexColor = (value: string) => /^#[0-9a-f]{6}$/i.test(value);

const Settings: React.FC = () => {
  const { accessToken } = useAuth();
  const { updateLocalSettings } = useStore();
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  // Saving the empty form after a failed load would wipe the stored settings
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);

  const [formData, setFormData] = useState({
    email: '',
    whatsappNumber: '',
    themeColor: '#581C87',
    enableCreditCard: true,
    enableRazorpay: true,
    razorpayKeyId: 'rzp_test_TFHJjhLymJTyfs',
    enablePaypal: true,
    enableCOD: true,
    facebookAppId: '',
    shopName: '',
    address: '',
    gstNumber: '',
    logo: '',
    enableTax: false,
    taxPercentage: 8,
    taxName: 'GST',
    enableDeliveryCharge: false,
    deliveryCharge: 40,
    enableFreeDeliveryThreshold: false,
    freeDeliveryThreshold: 500,
  });

  const [recentColors, setRecentColors] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('recentColors');
      return saved ? JSON.parse(saved) : ['#581C87', '#16A34A', '#0284C7'];
    } catch {
      return ['#581C87', '#16A34A', '#0284C7'];
    }
  });

  const updateThemeColor = (color: string) => setFormData(prev => ({ ...prev, themeColor: color }));

  const rememberColor = (color: string) => {
    const updated = [color, ...recentColors.filter(c => c.toLowerCase() !== color.toLowerCase())].slice(0, 6);
    localStorage.setItem('recentColors', JSON.stringify(updated));
    setRecentColors(updated);
  };

  useEffect(() => {
    const fetchSettings = async () => {
      if (!accessToken) return;
      try {
        const response = await fetch(`${API_BASE_URL}/admin/settings`, {
          headers: { 'Authorization': `Bearer ${accessToken}` }
        });
        if (response.ok) {
          const data = await response.json();
          if (data.settings) {
            setFormData({
              email: data.settings.email || '',
              whatsappNumber: data.settings.whatsappNumber || '',
              themeColor: data.settings.themeColor || '#581C87',
              enableCreditCard: data.settings.enableCreditCard !== false,
              enableRazorpay: data.settings.enableRazorpay !== false,
              razorpayKeyId: data.settings.razorpayKeyId || 'rzp_test_TFHJjhLymJTyfs',
              enablePaypal: data.settings.enablePaypal !== false,
              enableCOD: data.settings.enableCOD !== false,
              facebookAppId: data.settings.facebookAppId || '',
              shopName: data.settings.shopName || 'CosmeGlow Skincare',
              address: data.settings.address || '',
              gstNumber: data.settings.gstNumber || '',
              logo: data.settings.logo || '',
              enableTax: data.settings.enableTax || false,
              taxPercentage: data.settings.taxPercentage ?? 8,
              taxName: data.settings.taxName || 'GST',
              enableDeliveryCharge: data.settings.enableDeliveryCharge || false,
              deliveryCharge: data.settings.deliveryCharge ?? 40,
              enableFreeDeliveryThreshold: data.settings.enableFreeDeliveryThreshold || false,
              freeDeliveryThreshold: data.settings.freeDeliveryThreshold ?? 500,
            });
            setLoaded(true);
          }
        }
      } catch (error) {
        console.error('Error fetching admin settings:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchSettings();
  }, [accessToken]);

  /** Saves only the logo, so unsaved changes in the form stay unsaved. */
  const saveLogo = async (logo: string): Promise<boolean> => {
    const response = await fetch(`${API_BASE_URL}/admin/settings`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`
      },
      body: JSON.stringify({ logo })
    });
    if (!response.ok) return false;
    // The server frees the previous logo file once the new one is saved
    const data = await response.json();
    updateLocalSettings(data.settings);
    setFormData(prev => ({ ...prev, logo }));
    return true;
  };

  const handleLogoUpload = async (file: File) => {
    if (!accessToken) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Invalid file type. Only JPG, JPEG, PNG, WEBP, AVIF, and SVG images are supported.');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      toast.error('File size must be less than 10MB.');
      return;
    }

    setUploading(true);
    const uploadFormData = new FormData();
    uploadFormData.append('image', file);
    uploadFormData.append('folder', 'CosmeGlow/logo');

    try {
      const response = await fetch(`${API_BASE_URL}/admin/upload`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`
        },
        body: uploadFormData
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        toast.error(errData.message || 'Failed to upload logo');
      } else if (await saveLogo((await response.json()).url)) {
        toast.success('Logo saved');
      } else {
        toast.error('The logo was uploaded but could not be saved. Please try again.');
      }
    } catch (err) {
      console.error(err);
      toast.error('Error uploading logo');
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveLogo = async () => {
    if (!formData.logo || !accessToken) return;
    try {
      if (await saveLogo('')) {
        toast.success('Logo removed. The official logo is shown instead.');
      } else {
        toast.error('Failed to remove the logo. Please try again.');
      }
    } catch (err) {
      console.error('Error removing logo:', err);
      toast.error('Failed to remove the logo. Please try again.');
    }
  };

  const handleSave = async () => {
    if (!accessToken) return;
    if (!isHexColor(formData.themeColor)) {
      toast.error('The theme colour must look like #581C87.');
      return;
    }
    setSaving(true);
    try {
      const response = await fetch(`${API_BASE_URL}/admin/settings`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`
        },
        body: JSON.stringify(formData)
      });
      if (response.ok) {
        const data = await response.json();
        updateLocalSettings(data.settings);
        rememberColor(formData.themeColor);
        toast.success('Settings saved');
      } else {
        toast.error('Failed to save settings');
      }
    } catch (error) {
      console.error('Error saving settings:', error);
      toast.error('Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  if (loading || !loaded) {
    return (
      <AdminLayout title="Settings">
        {loading ? (
          <PageLoading />
        ) : (
          <PageMessage>Settings could not be loaded. Please refresh the page.</PageMessage>
        )}
      </AdminLayout>
    );
  }

  const set = (changes: Partial<typeof formData>) => setFormData(prev => ({ ...prev, ...changes }));

  const renderSwatch = (color: string, name: string) => {
    const active = formData.themeColor.toLowerCase() === color.toLowerCase();
    return (
      <button
        key={color}
        type="button"
        title={name}
        aria-label={name}
        aria-pressed={active}
        onClick={() => updateThemeColor(color)}
        className={`w-8 h-8 pointer-coarse:w-10 pointer-coarse:h-10 rounded-full border-2 border-white cursor-pointer ring-2 ${
          active ? 'ring-slate-900' : 'ring-transparent hover:ring-slate-300'
        }`}
        style={{ backgroundColor: color }}
      />
    );
  };

  return (
    <AdminLayout title="Settings">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 items-start">
        <div className="space-y-4 sm:space-y-6 min-w-0">
          <Card title="Store details">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Shop name" htmlFor="shopName">
                <input
                  id="shopName"
                  type="text"
                  value={formData.shopName}
                  onChange={(e) => set({ shopName: e.target.value })}
                  className="w-full"
                />
              </Field>
              <Field label="GST number" htmlFor="gstNumber">
                <input
                  id="gstNumber"
                  type="text"
                  value={formData.gstNumber}
                  onChange={(e) => set({ gstNumber: e.target.value })}
                  className="w-full"
                  placeholder="24AAAAA0000A1Z5"
                />
              </Field>
              <Field label="Support email" htmlFor="email">
                <input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => set({ email: e.target.value })}
                  className="w-full"
                  placeholder="support@cosmeglow.com"
                />
              </Field>
              <Field label="WhatsApp number" htmlFor="whatsappNumber">
                <input
                  id="whatsappNumber"
                  type="tel"
                  value={formData.whatsappNumber}
                  onChange={(e) => set({ whatsappNumber: e.target.value })}
                  className="w-full"
                  placeholder="10-digit number"
                />
              </Field>
              <Field label="Address" htmlFor="address" hint="Also printed on invoices." className="sm:col-span-2">
                <textarea
                  id="address"
                  rows={3}
                  value={formData.address}
                  onChange={(e) => set({ address: e.target.value })}
                  className="w-full"
                />
              </Field>
            </div>
          </Card>

          <Card title="Logo" subtitle="Saved as soon as you upload or remove it">
            <div className="flex flex-wrap items-center gap-4">
              <div className="h-16 w-40 border border-slate-200 rounded-lg bg-slate-50 flex items-center justify-center p-2">
                <StoreLogo src={formData.logo} alt="Store logo" className="max-h-full max-w-full object-contain" />
              </div>
              <div className="flex gap-2">
                <UploadButton accept="image/*" uploading={uploading} onFiles={([file]) => handleLogoUpload(file)}>
                  {formData.logo ? 'Replace' : 'Upload'}
                </UploadButton>
                {formData.logo && (
                  <Button variant="ghost" onClick={handleRemoveLogo} disabled={uploading}>
                    Remove
                  </Button>
                )}
              </div>
            </div>
          </Card>

          <Card title="Theme colour" subtitle="Used for buttons and highlights in the store">
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2.5">
                {PRESET_COLORS.map((color) => renderSwatch(color.value, color.name))}
              </div>
              <div className="flex flex-wrap items-end gap-3">
                <input
                  type="color"
                  aria-label="Pick a colour"
                  value={isHexColor(formData.themeColor) ? formData.themeColor : '#581C87'}
                  onChange={(e) => updateThemeColor(e.target.value)}
                  className="w-12 h-9 pointer-coarse:h-11 p-1 border border-slate-200 rounded-lg bg-white cursor-pointer"
                />
                <Field label="Colour code" required htmlFor="themeColor">
                  <input
                    id="themeColor"
                    type="text"
                    value={formData.themeColor}
                    onChange={(e) => updateThemeColor(e.target.value.trim())}
                    aria-invalid={!isHexColor(formData.themeColor)}
                    className="w-28 uppercase"
                    maxLength={7}
                  />
                </Field>
              </div>
              {recentColors.length > 0 && (
                <div>
                  <p className="text-xs text-slate-500 mb-2">Used recently</p>
                  <div className="flex flex-wrap gap-2.5">{recentColors.map((color) => renderSwatch(color, color))}</div>
                </div>
              )}
            </div>
          </Card>
        </div>

        <div className="space-y-4 sm:space-y-6 min-w-0">
          <Card title="Payment methods">
            <div className="space-y-4">
              <ToggleRow
                label="Razorpay"
                hint="UPI, cards and net banking. The keys are set on the server, not here."
                checked={formData.enableRazorpay}
                onChange={(checked) => set({ enableRazorpay: checked })}
              />
              <ToggleRow
                label="Cash on delivery"
                hint="The customer pays when the order arrives."
                checked={formData.enableCOD}
                onChange={(checked) => set({ enableCOD: checked })}
              />
              {!formData.enableRazorpay && !formData.enableCOD && (
                <p role="alert" className="text-xs text-red-600">
                  Turn on at least one method, otherwise customers cannot place orders.
                </p>
              )}
            </div>
          </Card>

          <Card title="Tax">
            <div className="space-y-4">
              <ToggleRow
                label="Charge tax"
                hint="Added to the order total."
                checked={formData.enableTax}
                onChange={(checked) => set({ enableTax: checked })}
              />
              {formData.enableTax && (
                <div className="grid grid-cols-2 gap-4">
                  <Field label="Name" htmlFor="taxName">
                    <input
                      id="taxName"
                      type="text"
                      value={formData.taxName}
                      onChange={(e) => set({ taxName: e.target.value })}
                      className="w-full"
                    />
                  </Field>
                  <Field label="Rate (%)" htmlFor="taxPercentage">
                    <input
                      id="taxPercentage"
                      type="number"
                      min={0}
                      value={formData.taxPercentage}
                      onChange={(e) => set({ taxPercentage: parseFloat(e.target.value) || 0 })}
                      className="w-full"
                    />
                  </Field>
                </div>
              )}
            </div>
          </Card>

          <Card title="Delivery">
            <div className="space-y-4">
              <ToggleRow
                label="Charge for delivery"
                hint="Added to the order total."
                checked={formData.enableDeliveryCharge}
                onChange={(checked) => set({ enableDeliveryCharge: checked })}
              />
              {formData.enableDeliveryCharge && (
                <>
                  <Field label="Delivery charge (₹)" htmlFor="deliveryCharge">
                    <input
                      id="deliveryCharge"
                      type="number"
                      min={0}
                      value={formData.deliveryCharge}
                      onChange={(e) => set({ deliveryCharge: parseFloat(e.target.value) || 0 })}
                      className="w-full"
                    />
                  </Field>
                  <ToggleRow
                    label="Free delivery on large orders"
                    checked={formData.enableFreeDeliveryThreshold}
                    onChange={(checked) => set({ enableFreeDeliveryThreshold: checked })}
                  />
                  {formData.enableFreeDeliveryThreshold && (
                    <Field label="Free for orders above (₹)" htmlFor="freeDeliveryThreshold">
                      <input
                        id="freeDeliveryThreshold"
                        type="number"
                        min={0}
                        value={formData.freeDeliveryThreshold}
                        onChange={(e) => set({ freeDeliveryThreshold: parseFloat(e.target.value) || 0 })}
                        className="w-full"
                      />
                    </Field>
                  )}
                </>
              )}
            </div>
          </Card>
        </div>
      </div>

      <SaveBar>
        <Button onClick={handleSave} loading={saving} disabled={uploading}>
          Save settings
        </Button>
      </SaveBar>
    </AdminLayout>
  );
};

export default Settings;
