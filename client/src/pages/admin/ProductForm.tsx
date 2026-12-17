import React, { useState, useEffect } from 'react';
import { ExternalLink, X } from 'lucide-react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { useFormik } from 'formik';
import * as Yup from 'yup';
import AdminLayout from '../../components/admin/AdminLayout';
import Card from '../../components/admin/Card';
import Button from '../../components/admin/Button';
import { useAuth } from '../../context/AuthContext';
import { fetchPublicProductById } from '../../services/products';
import { API_BASE_URL } from '../../config';
import Select from '../../components/admin/Select';
import BackLink from '../../components/admin/BackLink';
import Field from '../../components/admin/Field';
import IconButton from '../../components/admin/IconButton';
import ImageUpload from '../../components/admin/ImageUpload';
import UploadButton from '../../components/admin/UploadButton';
import ToggleRow from '../../components/admin/ToggleRow';
import SaveBar from '../../components/admin/SaveBar';
import { PageLoading, PageMessage } from '../../components/admin/PageState';
import { useStore } from '../../context/StoreContext';
import { deleteMedia } from '../../services/media';
import { VideoPlayer, parseVideoUrl } from '../../util/video.util';
import { compressImage } from '../../util/image.util';

const ProductForm: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { id } = useParams();
  const isEdit = !!id;
  const { accessToken } = useAuth();
  const { categories, refreshCategories, refreshProducts } = useStore();
  const [loading, setLoading] = useState(isEdit);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    if (categories.length === 0) {
      refreshCategories();
    }
  }, [categories.length, refreshCategories]);

  interface GalleryImage {
    public_id: string;
    url: string;
  }

  const [galleryImages, setGalleryImages] = useState<GalleryImage[]>([]);
  const [descriptionBanners, setDescriptionBanners] = useState<string[]>([]);
  const [uploadingDescBanner, setUploadingDescBanner] = useState(false);
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const isUploading = !!uploadingField || uploadingDescBanner;

  const validationSchema = Yup.object({
    name: Yup.string().required('Product name is required'),
    description: Yup.string().required('Description is required'),
    category: Yup.string().required('Category is required'),
    price: Yup.number()
      .typeError('Price must be a number')
      .positive('Price must be positive')
      .required('Price is required'),
    oldPrice: Yup.number()
      .typeError('Compare price must be a number')
      .positive('Compare price must be positive')
      .nullable(),
    discount: Yup.number()
      .typeError('Discount must be a number')
      .min(0, 'Discount cannot be negative')
      .max(100, 'Discount cannot exceed 100')
      .nullable(),
    stock: Yup.number()
      .typeError('Stock must be an integer')
      .integer('Stock must be an integer')
      .min(0, 'Stock cannot be negative')
      .required('Stock quantity is required'),
    sku: Yup.string().required('SKU is required'),
    status: Yup.string().required('Status is required'),
    image: Yup.string().required('Product main image is required'),
    ingredientsText: Yup.string().nullable(),
    volume: Yup.string().required('Product volume is required'),
    video: Yup.string().nullable(),
  });

  const formik = useFormik({
    initialValues: {
      name: '',
      description: '',
      // "Add product" on a category page starts with that category
      category: (location.state as { defaultCategory?: string } | null)?.defaultCategory || '',
      price: '',
      oldPrice: '',
      discount: '',
      stock: '',
      sku: '',
      status: 'active',
      isBestSeller: false,
      isNewArrival: false,
      image: '',
      ingredientsText: '',
      volume: '50ml',
      video: '',
      directionOfUse: '',
      additionalInfo: '',
      whyLoveItText: '',
    },
    validationSchema,
    onSubmit: async (values) => {
      const parseList = (val: string) =>
        val
          .split(/\n|,/)
          .map((item) => item.trim())
          .filter(Boolean);

      try {
        const url = isEdit
          ? `${API_BASE_URL}/admin/products/${id}`
          : `${API_BASE_URL}/admin/products`;

        const response = await fetch(url, {
          method: isEdit ? 'PUT' : 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${accessToken}`
          },
          body: JSON.stringify({
            name: values.name,
            description: values.description,
            category: values.category,
            price: parseFloat(values.price),
            oldPrice: values.oldPrice ? parseFloat(values.oldPrice) : null,
            discount: values.discount ? parseInt(values.discount, 10) : 0,
            stock: parseInt(values.stock, 10),
            sku: values.sku,
            status: values.status,
            isBestSeller: values.isBestSeller,
            isNewArrival: values.isNewArrival,
            image: values.image,
            // The store has no hover effect; the server still keeps this field
            hoverImage: values.image,
            volume: values.volume,
            video: values.video || '',
            images: galleryImages.filter((img) => img.url),
            descriptionBanners: descriptionBanners.filter(Boolean),
            directionOfUse: values.directionOfUse || '',
            additionalInfo: values.additionalInfo || '',
            whyLoveIt: values.whyLoveItText
              .split('\n')
              .map((s: string) => s.trim())
              .filter(Boolean),
            whyLoveItText: values.whyLoveItText,
            ingredients: parseList(values.ingredientsText),
          })
        });

        if (response.ok) {
          await refreshProducts();
          toast.success(isEdit ? 'Product updated successfully' : 'Product created successfully');
          navigate('/admin/products');
        } else {
          const data = await response.json();
          toast.error(data.message || 'Failed to save product');
        }
      } catch (error) {
        console.error('Error saving product:', error);
        toast.error('Failed to save product');
      }
    }
  });

  const handleImageUpload = async (file: File, field: 'image' | number) => {
    if (!file) return;

    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      toast.error('Invalid file type. Only JPG, JPEG, PNG, and WEBP are supported.');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error('File size must be less than 5MB.');
      return;
    }

    if (uploadingField) {
      toast.error('Please wait until the current upload is finished.');
      return;
    }

    const uploadKey = typeof field === 'number' ? `gallery-${field}` : field;
    setUploadingField(uploadKey);

    const compressed = await compressImage(file, 1400, 0.82);
    const uploadFormData = new FormData();
    uploadFormData.append('image', compressed);

    try {
      const response = await fetch(`${API_BASE_URL}/admin/upload`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`
        },
        body: uploadFormData
      });

      if (response.ok) {
        const data = await response.json();
        const uploadedUrl = data.url;
        const publicId = data.public_id;

        if (field === 'image') {
          await deleteMedia(formik.values.image, accessToken);
          formik.setFieldValue('image', uploadedUrl);
          toast.success('Product image uploaded successfully');
        } else {
          await deleteMedia(galleryImages[field]?.url, accessToken);
          setGalleryImages(prev => {
            const updated = [...prev];
            updated[field] = { public_id: publicId, url: uploadedUrl };
            return updated;
          });
          toast.success(`Gallery image #${field + 1} uploaded successfully`);
        }
      } else {
        const errData = await response.json();
        toast.error(errData.message || 'Image upload failed');
      }
    } catch (error) {
      console.error('Image Upload Error:', error);
      toast.error('Image upload failed');
    } finally {
      setUploadingField(null);
    }
  };

  const handleRemoveGalleryImage = async (index: number) => {
    await deleteMedia(galleryImages[index].url, accessToken);
    setGalleryImages(prev => prev.filter((_, i) => i !== index));
  };

  const handleClearImage = async () => {
    await deleteMedia(formik.values.image, accessToken);
    formik.setFieldValue('image', '');
    toast.info('Product image cleared.');
  };

  const handleVideoUpload = async (file: File) => {
    if (!file) return;

    const allowedTypes = ['video/mp4', 'video/webm', 'video/ogg', 'video/quicktime'];
    if (!allowedTypes.includes(file.type)) {
      toast.error('Invalid video format. Only MP4, WebM, OGG, and MOV are supported.');
      return;
    }

    if (file.size > 30 * 1024 * 1024) {
      toast.error('Video file size must be less than 30MB.');
      return;
    }

    if (uploadingField) {
      toast.error('Please wait until the current upload is finished.');
      return;
    }

    setUploadingField('video');
    const uploadFormData = new FormData();
    uploadFormData.append('video', file);

    try {
      const response = await fetch(`${API_BASE_URL}/admin/upload-video`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`
        },
        body: uploadFormData
      });

      if (response.ok) {
        const data = await response.json();
        await deleteMedia(formik.values.video, accessToken);
        formik.setFieldValue('video', data.url);
        toast.success('Video uploaded successfully');
      } else {
        const errData = await response.json();
        toast.error(errData.message || 'Video upload failed');
      }
    } catch (error) {
      console.error('Video Upload Error:', error);
      toast.error('Video upload failed');
    } finally {
      setUploadingField(null);
    }
  };

  useEffect(() => {
    if (isEdit && id && accessToken) {
      const fetchProduct = async () => {
        try {
          const product = await fetchPublicProductById(id);
          if (product) {
            formik.setValues({
              name: product.name,
              description: product.description,
              category: product.categoryId || product.category,
              price: product.price.toString(),
              oldPrice: product.oldPrice?.toString() || '',
              discount: product.discount?.toString() || '',
              stock: product.stock !== undefined && product.stock !== null ? product.stock.toString() : '0',
              sku: product.sku || '',
              status: product.status || 'active',
              isBestSeller: Boolean(product.isBestSeller),
              isNewArrival: Boolean(product.isNewArrival ?? product.isNew),
              image: product.image,
              ingredientsText: product.ingredients?.join('\n') || '',
              volume: product.volume || '50ml',
              video: product.video || '',
              directionOfUse: product.directionOfUse || '',
              additionalInfo: product.additionalInfo || '',
              whyLoveItText: (product.whyLoveIt || []).join('\n'),
            });

            setDescriptionBanners(product.descriptionBanners || []);

            const formattedImages: GalleryImage[] = (product.images || []).map((img: any) => {
              if (typeof img === 'string') {
                return { public_id: '', url: img };
              }
              return { public_id: img.public_id || '', url: img.url || '' };
            });
            // Older products have a separate hover photo. The product page shows it with the
            // gallery, so it is listed there and can be replaced or removed.
            const hoverPhoto = product.hoverImage;
            if (hoverPhoto && hoverPhoto !== product.image && !formattedImages.some((img) => img.url === hoverPhoto)) {
              formattedImages.unshift({ public_id: '', url: hoverPhoto });
            }
            setGalleryImages(formattedImages);
          } else {
            setLoadFailed(true);
          }
        } catch (error) {
          console.error('Error fetching product:', error);
          setLoadFailed(true);
        } finally {
          setLoading(false);
        }
      };

      fetchProduct();
    }
  }, [isEdit, id, accessToken]);

  const uploadDescriptionBanner = async (file: File) => {
    setUploadingDescBanner(true);
    try {
      const formData = new FormData();
      formData.append('image', await compressImage(file, 1400, 0.7));
      formData.append('folder', 'CosmeGlow/description-banners');
      const response = await fetch(`${API_BASE_URL}/admin/upload`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${accessToken}` },
        body: formData
      });
      const data = await response.json().catch(() => ({}));
      if (response.ok) {
        setDescriptionBanners((prev) => [...prev, data.url]);
        toast.success('Banner added');
      } else {
        toast.error(data.message || 'Failed to upload banner');
      }
    } catch (error) {
      console.error('Banner Upload Error:', error);
      toast.error('Failed to upload banner');
    } finally {
      setUploadingDescBanner(false);
    }
  };

  const removeDescriptionBanner = (index: number) => {
    deleteMedia(descriptionBanners[index], accessToken);
    setDescriptionBanners((prev) => prev.filter((_, i) => i !== index));
  };

  const removeVideo = async () => {
    await deleteMedia(formik.values.video, accessToken);
    formik.setFieldValue('video', '');
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const errors = await formik.validateForm();
    await formik.submitForm();
    if (Object.keys(errors).length === 0) return;
    // The first wrong field may be far above the save button
    toast.error('Please check the marked fields.');
    (Array.from(form.elements) as HTMLElement[]).find((element) => element.id in errors)?.focus();
  };

  if (loading || loadFailed) {
    return (
      <AdminLayout title="Edit product">
        <BackLink to="/admin/products">Products</BackLink>
        {loading ? <PageLoading /> : <PageMessage>This product could not be loaded. It may have been deleted.</PageMessage>}
      </AdminLayout>
    );
  }

  type FieldName = keyof typeof formik.values & string;

  const errorOf = (name: FieldName) => (formik.touched[name] && formik.errors[name]) || '';

  /** Text box with its label and error, connected to the form */
  const renderInput = (
    name: FieldName,
    label: string,
    { className, hint, rows, required, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { hint?: string; rows?: number } = {}
  ) => {
    const shared = {
      id: name,
      name,
      value: formik.values[name] as string,
      onChange: formik.handleChange,
      onBlur: formik.handleBlur,
      placeholder: props.placeholder,
      'aria-invalid': Boolean(errorOf(name)),
      className: 'w-full',
    };
    return (
      <Field label={label} required={required} htmlFor={name} error={errorOf(name)} hint={hint} className={className}>
        {rows ? <textarea {...shared} rows={rows} /> : <input type="text" {...props} {...shared} />}
      </Field>
    );
  };

  return (
    <AdminLayout title={isEdit ? 'Edit product' : 'Add product'}>
      <BackLink to="/admin/products">Products</BackLink>

      <form onSubmit={handleSubmit} noValidate>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6 items-start">
          <div className="lg:col-span-2 space-y-4 sm:space-y-6 min-w-0">
            <Card title="Basic details">
              <div className="space-y-4">
                {renderInput('name', 'Name', { required: true })}
                {renderInput('description', 'Description', { rows: 6, required: true })}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <Field label="Category" required htmlFor="category" error={errorOf('category')}>
                    <Select
                      id="category"
                      value={formik.values.category}
                      onChange={(val) => formik.setFieldValue('category', val)}
                      error={Boolean(errorOf('category'))}
                      placeholder="Choose a category"
                      options={categories.map((cat) => ({
                        value: cat._id || cat.id,
                        label: cat.isActive ? cat.name : `${cat.name} (hidden)`
                      }))}
                    />
                  </Field>
                  {renderInput('volume', 'Size', { placeholder: '50ml', required: true })}
                  {renderInput('sku', 'SKU', { placeholder: 'SKU-001', required: true })}
                </div>
              </div>
            </Card>

            <Card title="Price and stock">
              <div className="grid grid-cols-2 gap-4">
                {renderInput('price', 'Price (₹)', { type: 'number', min: 0, step: '0.01', required: true })}
                {renderInput('oldPrice', 'Old price (₹)', {
                  type: 'number',
                  min: 0,
                  step: '0.01',
                  hint: 'Shown crossed out.',
                })}
                {renderInput('discount', 'Discount (%)', { type: 'number', min: 0, max: 100 })}
                {renderInput('stock', 'Stock', { type: 'number', min: 0, required: true })}
              </div>
            </Card>

            <Card title="Product page text">
              <div className="space-y-4">
                {renderInput('whyLoveItText', "Why you'll love it", { rows: 4, hint: 'One point per line.' })}
                {renderInput('directionOfUse', 'How to use', { rows: 4 })}
                {renderInput('ingredientsText', 'Ingredients', { rows: 4, hint: 'One per line, or separated by commas.' })}
                {renderInput('additionalInfo', 'Additional information', {
                  rows: 4,
                  placeholder: 'Storage, country of origin, manufacturer...',
                })}
              </div>
            </Card>

            <Card
              title="Description banners"
              subtitle="Wide pictures under the description on the product page"
              action={
                <UploadButton size="sm" uploading={uploadingDescBanner} onFiles={([file]) => uploadDescriptionBanner(file)}>
                  Add
                </UploadButton>
              }
            >
              {descriptionBanners.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {descriptionBanners.map((url, index) => (
                    <div key={url} className="relative rounded-lg overflow-hidden border border-slate-200 bg-slate-50">
                      <img src={url} alt={`Banner ${index + 1}`} className="w-full h-28 object-cover" />
                      <IconButton
                        icon={X}
                        label={`Remove banner ${index + 1}`}
                        tone="danger"
                        onClick={() => removeDescriptionBanner(index)}
                        className="absolute top-1.5 right-1.5 bg-white/95 border border-slate-200"
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500">No banners yet.</p>
              )}
            </Card>
          </div>

          <div className="space-y-4 sm:space-y-6 min-w-0">
            <Card title="Visibility">
              <div className="space-y-4">
                <Field label="Status" required htmlFor="status" error={errorOf('status')}>
                  <Select
                    id="status"
                    value={formik.values.status}
                    onChange={(val) => formik.setFieldValue('status', val)}
                    options={[
                      { value: 'active', label: 'Shown in store' },
                      { value: 'inactive', label: 'Hidden' }
                    ]}
                  />
                </Field>
                <ToggleRow
                  label="Best seller"
                  checked={formik.values.isBestSeller}
                  onChange={(checked) => formik.setFieldValue('isBestSeller', checked)}
                />
                <ToggleRow
                  label="New arrival"
                  checked={formik.values.isNewArrival}
                  onChange={(checked) => formik.setFieldValue('isNewArrival', checked)}
                />
              </div>
            </Card>

            <Card title="Photos" subtitle="JPG, PNG or WEBP up to 5 MB">
              <div className="space-y-4">
                <Field label="Main" required error={errorOf('image')}>
                  <ImageUpload
                    id="image"
                    label="main photo"
                    value={formik.values.image}
                    onFile={(file) => handleImageUpload(file, 'image')}
                    onRemove={handleClearImage}
                    uploading={uploadingField === 'image'}
                    error={Boolean(errorOf('image'))}
                    shape="aspect-[4/3]"
                  />
                </Field>
                <Field label="Gallery">
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-3">
                    {galleryImages.map((image, index) => (
                      <ImageUpload
                        key={image.url || index}
                        label={`gallery photo ${index + 1}`}
                        value={image.url}
                        onFile={(file) => handleImageUpload(file, index)}
                        onRemove={() => handleRemoveGalleryImage(index)}
                        uploading={uploadingField === `gallery-${index}`}
                      />
                    ))}
                    <ImageUpload
                      key="add"
                      label="gallery photo"
                      onFile={(file) => handleImageUpload(file, galleryImages.length)}
                      uploading={uploadingField === `gallery-${galleryImages.length}`}
                    />
                  </div>
                </Field>
              </div>
            </Card>

            <Card title="Video">
              <div className="space-y-3">
                <Field label="Video link" htmlFor="video" hint="YouTube, Vimeo, Google Drive or a direct video link.">
                  <input
                    id="video"
                    type="text"
                    name="video"
                    value={formik.values.video}
                    onChange={(e) => {
                      // People also paste the whole embed code; keep only its address
                      const embed = e.target.value.match(/src=["']([^"']+)["']/i);
                      formik.setFieldValue('video', embed?.[1] || e.target.value);
                    }}
                    onBlur={formik.handleBlur}
                    className="w-full"
                    placeholder="https://"
                  />
                </Field>

                {formik.values.video && (
                  <div>
                    <div className="w-full aspect-video bg-black rounded-lg overflow-hidden">
                      <VideoPlayer
                        url={formik.values.video}
                        className="w-full h-full border-0 object-contain bg-black"
                        autoPlay={false}
                        muted={true}
                        controls={true}
                        title="Product Video Preview"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-2">
                      <span className="text-xs text-slate-500">
                        {parseVideoUrl(formik.values.video)?.platformName || 'Video'}
                      </span>
                      <span className="flex">
                        <IconButton
                          icon={ExternalLink}
                          label="Open video in a new tab"
                          onClick={() =>
                            window.open(
                              parseVideoUrl(formik.values.video)?.originalUrl || formik.values.video,
                              '_blank',
                              'noopener'
                            )
                          }
                        />
                        <IconButton icon={X} label="Remove video" tone="danger" onClick={removeVideo} />
                      </span>
                    </div>
                  </div>
                )}

                <UploadButton
                  accept="video/mp4,video/webm,video/ogg,video/quicktime"
                  uploading={uploadingField === 'video'}
                  onFiles={([file]) => handleVideoUpload(file)}
                  className="w-full"
                >
                  Upload video (max 30 MB)
                </UploadButton>
              </div>
            </Card>
          </div>
        </div>

        <SaveBar>
          <Button variant="secondary" onClick={() => navigate('/admin/products')}>
            Cancel
          </Button>
          <Button type="submit" loading={formik.isSubmitting} disabled={isUploading}>
            {isUploading ? 'Uploading...' : isEdit ? 'Save changes' : 'Add product'}
          </Button>
        </SaveBar>
      </form>
    </AdminLayout>
  );
};

export default ProductForm;
