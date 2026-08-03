import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router';
import { useAuth } from '../contexts/authContext';
import { fetchListingById, updateListing } from '../services/api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Button } from '../components/ui/button';
import { Label } from '../components/ui/label';
import { Textarea } from '../components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Alert, AlertDescription } from '../components/ui/alert';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../components/ui/dialog';
import { AlertCircle, AlertTriangle, Save, X, ImageIcon } from 'lucide-react';
import { toast } from 'sonner';
import Cropper from 'react-easy-crop';
import { FormErrorAlert } from '../components/formErrorAlert';
import { blurPriceInputOnWheel, formatPriceForInput, getPriceInputValidationMessage, parsePriceInput } from '../utils/formatPrice';
import {
  getCourseCodeContinueMessage,
  getCourseCodeValidationMessage,
  getListingRequiredFieldsMessage,
} from '../utils/listingFormValidation';

const categories = ['Learning Materials', 'Electronics', 'Furniture', 'Miscellaneous'];
const conditions = ['New', 'Like New', 'Good', 'Fair'];
const CROP_ASPECT_RATIO = 1;
const STANDARD_IMAGE_WIDTH = 1200;
const STANDARD_IMAGE_HEIGHT = 1200;
const STANDARD_IMAGE_QUALITY = 0.9;
const MAX_LISTING_IMAGES = 5;
const MAX_LISTING_PRICE = 100000;
const COURSE_CODE_MAX_LENGTH = 10;
const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
const normalizeCourseCodeForDisplay = (rawCourseCode) => {
  const compact = rawCourseCode.replace(/\s+/g, '');
  const match = compact.match(/^([A-Za-z]+)(\d+)$/);
  if (!match) return rawCourseCode.trim();
  const [, letters, numbers] = match;
  return `${letters.toUpperCase()} ${numbers}`;
};

const readFileSignature = (file) =>
  new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(new Uint8Array(e.target.result));
    reader.onerror = () => resolve(null);
    reader.readAsArrayBuffer(file.slice(0, 12));
  });

const isValidImageSignature = (bytes) => {
  if (!bytes || bytes.length < 3) return false;
  if (bytes[0] === 0xFF && bytes[1] === 0xD8 && bytes[2] === 0xFF) return true; // JPEG
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4E && bytes[3] === 0x47) return true; // PNG
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) return true; // GIF
  if (bytes.length >= 12 && // WebP: RIFF????WEBP
      bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
      bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) return true;
  return false;
};

const createImageElement = (src) =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });

const getStandardizedCroppedImageFile = async (imageSrc, croppedAreaPixels, originalFileName = 'listing-image.jpg') => {
  const image = await createImageElement(imageSrc);
  const canvas = document.createElement('canvas');
  canvas.width = STANDARD_IMAGE_WIDTH;
  canvas.height = STANDARD_IMAGE_HEIGHT;

  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('Failed to process image');
  }

  context.fillStyle = '#f3f4f6';
  context.fillRect(0, 0, STANDARD_IMAGE_WIDTH, STANDARD_IMAGE_HEIGHT);

  // Clamp source rect to actual image bounds (handles zoom-out where crop extends beyond image edges)
  const srcX = Math.max(0, croppedAreaPixels.x);
  const srcY = Math.max(0, croppedAreaPixels.y);
  const srcRight = Math.min(croppedAreaPixels.x + croppedAreaPixels.width, image.naturalWidth);
  const srcBottom = Math.min(croppedAreaPixels.y + croppedAreaPixels.height, image.naturalHeight);
  const srcW = srcRight - srcX;
  const srcH = srcBottom - srcY;

  if (srcW > 0 && srcH > 0) {
    const dstX = ((srcX - croppedAreaPixels.x) / croppedAreaPixels.width) * STANDARD_IMAGE_WIDTH;
    const dstY = ((srcY - croppedAreaPixels.y) / croppedAreaPixels.height) * STANDARD_IMAGE_HEIGHT;
    const dstW = (srcW / croppedAreaPixels.width) * STANDARD_IMAGE_WIDTH;
    const dstH = (srcH / croppedAreaPixels.height) * STANDARD_IMAGE_HEIGHT;
    context.drawImage(image, srcX, srcY, srcW, srcH, dstX, dstY, dstW, dstH);
  }

  const blob = await new Promise((resolve) => {
    canvas.toBlob((result) => resolve(result), 'image/jpeg', STANDARD_IMAGE_QUALITY);
  });

  if (!blob) {
    throw new Error('Failed to process image');
  }

  const normalizedName = originalFileName.replace(/\.[^.]+$/, '') || 'listing-image';
  return new File([blob], `${normalizedName}.jpg`, { type: 'image/jpeg' });
};

const imageUrlToFile = async (url, fallbackName = 'listing-image.jpg') => {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error('Failed to load image for cropping');
  }
  const blob = await response.blob();
  const extensionFromType = blob.type?.split('/')?.[1] || 'jpg';
  const baseName = fallbackName.replace(/\.[^.]+$/, '') || 'listing-image';
  return new File([blob], `${baseName}.${extensionFromType}`, {
    type: blob.type || 'image/jpeg',
  });
};

const isObjectUrl = (value) => typeof value === 'string' && value.startsWith('blob:');
const revokeIfObjectUrl = (value) => {
  if (isObjectUrl(value)) {
    URL.revokeObjectURL(value);
  }
};

export default function EditItem() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const fromItemDetail = location.state?.fromItemDetail === true;
  const fromDashboardListings = location.state?.fromDashboardListings === true;
  const { user } = useAuth();
  const navigateAfterEdit = React.useCallback(() => {
    if (fromItemDetail) {
      if (typeof window !== 'undefined' && window.history.length > 1) {
        navigate(-1);
        return;
      }
      navigate(`/item/${id}`);
      return;
    }

    if (fromDashboardListings) {
      navigate('/dashboard', { state: { returnToListings: true } });
      return;
    }

    navigate(`/item/${id}`);
  }, [fromItemDetail, fromDashboardListings, id, navigate]);

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    price: '',
    category: '',
    condition: '',
    courseCode: '',
  });
  const [imageFiles, setImageFiles] = useState([]);
  const [imagePreviews, setImagePreviews] = useState([]);
  const [originalImageFiles, setOriginalImageFiles] = useState([]);
  const [savedCropAreas, setSavedCropAreas] = useState([]);
  const [cropQueue, setCropQueue] = useState([]);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPercentages, setCroppedAreaPercentages] = useState(null);
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [draggedImageIndex, setDraggedImageIndex] = useState(null);
  const imageFileInputRef = useRef(null);
  const imagePreviewsRef = useRef([]);
  const cropQueueRef = useRef([]);
  const cropperContainerRef = useRef(null);
  const mediaLoadedDimensionsRef = useRef(null);
  const croppedAreaPercentagesRef = useRef(null);
  const currentCropItem = cropQueue[0];
  const currentCropImageUrl = currentCropItem?.sourceUrl || '';
  const pendingNewCropCount = cropQueue.filter((item) => typeof item.replaceIndex !== 'number').length;
  const hasPendingCrops = cropQueue.length > 0;
  const [isDragging, setIsDragging] = useState(false);
  const [imageError, setImageError] = useState('');
  const [formError, setFormError] = useState('');
  const [courseCodePrompt, setCourseCodePrompt] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [showReapprovalWarning, setShowReapprovalWarning] = useState(false);
  const [originalFormData, setOriginalFormData] = useState(null);
  const [originalImageUrls, setOriginalImageUrls] = useState([]);
  const [courseCodeContinueConfirmed, setCourseCodeContinueConfirmed] = useState(false);

  const priceInputError = getPriceInputValidationMessage(formData.price, MAX_LISTING_PRICE);
  const courseCodeInputError = getCourseCodeValidationMessage(formData.courseCode);
  const hasMissingRequiredFields = !formData.title.trim()
    || !formData.description.trim()
    || !formData.price
    || !formData.category
    || !formData.condition
    || imageFiles.length === 0;
  const requiredFieldsMessage = hasMissingRequiredFields
    ? getListingRequiredFieldsMessage(true)
    : '';
  const isSaveDisabled = isSubmitting || isProcessingImage || hasPendingCrops
    || Boolean(priceInputError) || Boolean(courseCodeInputError) || hasMissingRequiredFields;
  const saveDisabledReason = priceInputError
    || courseCodeInputError
    || requiredFieldsMessage
    || '';

  useEffect(() => {
    if (!user) {
      toast.error('Please login to edit items');
      navigate('/login');
      return;
    }
    if (!id) {
      toast.error('Item not found');
      navigate('/');
      return;
    }

    fetchListingById(id)
      .then((item) => {
        if (!item) {
          toast.error('Item not found');
          navigate('/');
          return;
        }
        if (item.sellerId !== user.id) {
          toast.error('You can only edit your own listings');
          navigate(`/item/${id}`);
          return;
        }
        if (item.status === 'pending') {
          toast.error('Pending listings cannot be edited');
          navigate(`/item/${id}`);
          return;
        }
        const normalizedCategory = item.category === 'Books' ? 'Learning Materials' : item.category;
        const initialFormData = {
          title: item.title,
          description: item.description,
          price: formatPriceForInput(item.price),
          category: normalizedCategory,
          condition: item.condition,
          courseCode: item.courseCode || '',
        };
        setFormData(initialFormData);
        setOriginalFormData(initialFormData);
        const existingImages = Array.isArray(item.images) ? item.images.filter(Boolean).slice(0, MAX_LISTING_IMAGES) : [];
        setOriginalImageUrls(existingImages);
        setImagePreviews(existingImages);
        setImageFiles(existingImages);
        setOriginalImageFiles(existingImages.map(() => null));
        setSavedCropAreas(existingImages.map(() => null));
        setIsLoading(false);
        setShowReapprovalWarning(true);
      })
      .catch(() => {
        toast.error('Failed to load item');
        navigate('/');
      });
  }, [id, user, navigate]);

  const handleChange = (field, value) => {
    if (field === 'category' || field === 'courseCode') {
      setCourseCodeContinueConfirmed(false);
      setCourseCodePrompt('');
    }
    if (field === 'courseCode') {
      setFormData((prev) => ({ ...prev, [field]: value }));
      return;
    }
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const queueImagesForCropping = async (files) => {
    if (!files || files.length === 0) return;
    const currentTotal = imageFiles.length + cropQueue.length;
    const remainingSlots = MAX_LISTING_IMAGES - currentTotal;
    if (remainingSlots <= 0) {
      setImageError(`You can upload up to ${MAX_LISTING_IMAGES} images`);
      return;
    }

    const selectedFiles = Array.from(files).slice(0, remainingSlots);

    const oversized = selectedFiles.find((file) => file.size > 5 * 1024 * 1024);
    if (oversized) {
      setImageError('Each image must be under 5 MB. Please compress or resize the image before uploading.');
      return;
    }

    // Validate actual file content via magic bytes — catches files renamed to look like images
    const signatures = await Promise.all(selectedFiles.map(readFileSignature));
    const fakeIndex = signatures.findIndex((sig) => !isValidImageSignature(sig));
    if (fakeIndex !== -1) {
      setImageError(`"${selectedFiles[fakeIndex].name}" is not a valid image file.`);
      return;
    }

    const queueItems = selectedFiles.map((file) => ({
      sourceUrl: URL.createObjectURL(file),
      name: file.name || 'listing-image.jpg',
      originalFile: file,
      cropSessionKey: `${Date.now()}-${Math.random()}`,
    }));
    setCropQueue((prev) => [...prev, ...queueItems]);
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setCroppedAreaPercentages(null);
    mediaLoadedDimensionsRef.current = null;
    croppedAreaPercentagesRef.current = null;
    setImageError('');

    if (files.length > remainingSlots) {
      setImageError(`Only ${remainingSlots} more image(s) can be added (max ${MAX_LISTING_IMAGES})`);
    }
  };

  const openImagePicker = () => {
    if (!imageFileInputRef.current) return;
    imageFileInputRef.current.value = '';
    imageFileInputRef.current.click();
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    queueImagesForCropping(e.dataTransfer.files);
  };

  const handleCropperMediaLoaded = (mediaSize) => {
    const { naturalWidth, naturalHeight } = mediaSize;
    mediaLoadedDimensionsRef.current = { naturalWidth, naturalHeight };
    if (currentCropItem?.initialCroppedAreaPercentages) return;
    const fitZoom = Math.max(0.5, Math.min(naturalWidth, naturalHeight) / Math.max(naturalWidth, naturalHeight));
    setCroppedAreaPercentages(null);
    croppedAreaPercentagesRef.current = null;
    setZoom(fitZoom);
    setCrop({ x: 0, y: 0 });
  };

  const handleCropComplete = (areaPercentages) => {
    croppedAreaPercentagesRef.current = areaPercentages;
    setCroppedAreaPercentages(areaPercentages);
  };

  const computeCroppedAreaPixels = () => {
    const dims = mediaLoadedDimensionsRef.current;
    const container = cropperContainerRef.current;
    if (!dims || !container) return null;
    const { naturalWidth, naturalHeight } = dims;
    const containerWidth = container.clientWidth;
    const containerHeight = container.clientHeight;
    const cropSize = Math.min(containerWidth, containerHeight);
    const baseScale = naturalWidth >= naturalHeight
      ? cropSize / naturalHeight
      : cropSize / naturalWidth;
    const displayedWidth = naturalWidth * baseScale * zoom;
    const displayedHeight = naturalHeight * baseScale * zoom;
    const imageLeft = containerWidth / 2 + crop.x - displayedWidth / 2;
    const imageTop = containerHeight / 2 + crop.y - displayedHeight / 2;
    const cropBoxLeft = (containerWidth - cropSize) / 2;
    const cropBoxTop = (containerHeight - cropSize) / 2;
    const pixelScale = 1 / (baseScale * zoom);
    return {
      x: (cropBoxLeft - imageLeft) * pixelScale,
      y: (cropBoxTop - imageTop) * pixelScale,
      width: cropSize * pixelScale,
      height: cropSize * pixelScale,
    };
  };

  const applyCrop = async () => {
    if (!currentCropItem || !currentCropImageUrl) return;
    const pixelsToUse = computeCroppedAreaPixels();
    const percentagesToUse = croppedAreaPercentagesRef.current;
    console.log('[Crop] croppedAreaPixels on apply:', pixelsToUse);

    if (!pixelsToUse) return;

    try {
      setIsProcessingImage(true);
      const croppedFile = await getStandardizedCroppedImageFile(currentCropImageUrl, pixelsToUse, currentCropItem.name);
      const processedPreviewUrl = URL.createObjectURL(croppedFile);
      const isReplacingExisting = typeof currentCropItem.replaceIndex === 'number';

      if (isReplacingExisting) {
        const replaceIndex = currentCropItem.replaceIndex;
        setImageFiles((prev) => {
          const next = [...prev];
          next[replaceIndex] = croppedFile;
          return next;
        });
        setImagePreviews((prev) => {
          const next = [...prev];
          revokeIfObjectUrl(next[replaceIndex]);
          next[replaceIndex] = processedPreviewUrl;
          return next;
        });
        setOriginalImageFiles((prev) => {
          const next = [...prev];
          next[replaceIndex] = currentCropItem.originalFile;
          return next;
        });
        setSavedCropAreas((prev) => {
          const next = [...prev];
          next[replaceIndex] = percentagesToUse;
          return next;
        });
      } else {
        setImageFiles((prev) => [...prev, croppedFile]);
        setImagePreviews((prev) => [...prev, processedPreviewUrl]);
        setOriginalImageFiles((prev) => [...prev, currentCropItem.originalFile]);
        setSavedCropAreas((prev) => [...prev, percentagesToUse]);
      }

      revokeIfObjectUrl(currentCropImageUrl);
      setCropQueue((prev) => prev.slice(1));
      setCrop({ x: 0, y: 0 });
      setZoom(1);
      setCroppedAreaPercentages(null);
      croppedAreaPercentagesRef.current = null;
      mediaLoadedDimensionsRef.current = null;
      setImageError('');
    } catch {
      setImageError('Unable to crop image. Please try another image.');
    } finally {
      setIsProcessingImage(false);
    }
  };

  const clearImageSelection = () => {
    revokeIfObjectUrl(currentCropImageUrl);
    setCropQueue((prev) => prev.slice(1));
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setCroppedAreaPercentages(null);
    mediaLoadedDimensionsRef.current = null;
    croppedAreaPercentagesRef.current = null;
    setImageError('');
    if (imageFileInputRef.current) {
      imageFileInputRef.current.value = '';
    }
  };

  const handleUseFullImage = async () => {
    if (!currentCropItem || !currentCropImageUrl) return;
    try {
      setIsProcessingImage(true);
      const img = await createImageElement(currentCropImageUrl);
      const scale = Math.min(1, STANDARD_IMAGE_WIDTH / img.naturalWidth, STANDARD_IMAGE_HEIGHT / img.naturalHeight);
      const w = Math.round(img.naturalWidth * scale);
      const h = Math.round(img.naturalHeight * scale);
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      canvas.getContext('2d').drawImage(img, 0, 0, w, h);
      const blob = await new Promise((resolve) => canvas.toBlob((r) => resolve(r), 'image/jpeg', STANDARD_IMAGE_QUALITY));
      if (!blob) throw new Error('Failed to process image');
      const baseName = (currentCropItem.name || 'listing-image').replace(/\.[^.]+$/, '');
      const fullFile = new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' });
      const previewUrl = URL.createObjectURL(fullFile);
      const isReplace = typeof currentCropItem.replaceIndex === 'number';
      if (isReplace) {
        const idx = currentCropItem.replaceIndex;
        setImageFiles((prev) => { const n = [...prev]; n[idx] = fullFile; return n; });
        setImagePreviews((prev) => { const n = [...prev]; revokeIfObjectUrl(n[idx]); n[idx] = previewUrl; return n; });
        setOriginalImageFiles((prev) => { const n = [...prev]; n[idx] = currentCropItem.originalFile; return n; });
        setSavedCropAreas((prev) => { const n = [...prev]; n[idx] = null; return n; });
      } else {
        setImageFiles((prev) => [...prev, fullFile]);
        setImagePreviews((prev) => [...prev, previewUrl]);
        setOriginalImageFiles((prev) => [...prev, currentCropItem.originalFile]);
        setSavedCropAreas((prev) => [...prev, null]);
      }
      revokeIfObjectUrl(currentCropImageUrl);
      setCropQueue((prev) => prev.slice(1));
      setCrop({ x: 0, y: 0 });
      setZoom(1);
      setCroppedAreaPercentages(null);
      croppedAreaPercentagesRef.current = null;
      mediaLoadedDimensionsRef.current = null;
      setImageError('');
    } catch {
      setImageError('Unable to process image. Please try another.');
    } finally {
      setIsProcessingImage(false);
    }
  };

  const removeCroppedImage = (indexToRemove) => {
    setImageFiles((prev) => prev.filter((_, index) => index !== indexToRemove));
    setOriginalImageFiles((prev) => prev.filter((_, index) => index !== indexToRemove));
    setSavedCropAreas((prev) => prev.filter((_, index) => index !== indexToRemove));
    setImagePreviews((prev) => {
      const next = [...prev];
      revokeIfObjectUrl(next[indexToRemove]);
      return next.filter((_, index) => index !== indexToRemove);
    });
    if (imageFileInputRef.current) {
      imageFileInputRef.current.value = '';
    }
  };

  const clearAllImages = () => {
    imagePreviews.forEach((url) => revokeIfObjectUrl(url));
    cropQueue.forEach((item) => revokeIfObjectUrl(item.sourceUrl));
    setImageFiles([]);
    setImagePreviews([]);
    setOriginalImageFiles([]);
    setSavedCropAreas([]);
    setCropQueue([]);
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setCroppedAreaPercentages(null);
    mediaLoadedDimensionsRef.current = null;
    croppedAreaPercentagesRef.current = null;
    setImageError('');
    if (imageFileInputRef.current) {
      imageFileInputRef.current.value = '';
    }
  };

  useEffect(() => {
    imagePreviewsRef.current = imagePreviews;
  }, [imagePreviews]);

  useEffect(() => {
    cropQueueRef.current = cropQueue;
  }, [cropQueue]);

  useEffect(() => () => {
    imagePreviewsRef.current.forEach((url) => revokeIfObjectUrl(url));
    cropQueueRef.current.forEach((item) => revokeIfObjectUrl(item.sourceUrl));
  }, []);

  const setMainImage = (index) => {
    if (index <= 0 || index >= imageFiles.length) return;
    setImageFiles((prev) => {
      const next = [...prev];
      const [selected] = next.splice(index, 1);
      next.unshift(selected);
      return next;
    });
    setOriginalImageFiles((prev) => {
      const next = [...prev];
      const [selected] = next.splice(index, 1);
      next.unshift(selected);
      return next;
    });
    setSavedCropAreas((prev) => {
      const next = [...prev];
      const [selected] = next.splice(index, 1);
      next.unshift(selected);
      return next;
    });
    setImagePreviews((prev) => {
      const next = [...prev];
      const [selected] = next.splice(index, 1);
      next.unshift(selected);
      return next;
    });
  };

  const reorderImages = (fromIndex, toIndex) => {
    if (
      fromIndex === null ||
      toIndex === null ||
      fromIndex === toIndex ||
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= imageFiles.length ||
      toIndex >= imageFiles.length
    ) {
      return;
    }

    setImageFiles((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
    setOriginalImageFiles((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
    setSavedCropAreas((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
    setImagePreviews((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  };

  const handleThumbDragStart = (index) => {
    setDraggedImageIndex(index);
  };

  const handleThumbDrop = (targetIndex) => {
    reorderImages(draggedImageIndex, targetIndex);
    setDraggedImageIndex(null);
  };

  const handleThumbDragEnd = () => {
    setDraggedImageIndex(null);
  };

  const adjustCropForImage = async (index) => {
    try {
      let originalFile = originalImageFiles[index];
      if (!originalFile) {
        const sourceUrl = imagePreviews[index];
        if (!sourceUrl) {
          setImageError('Unable to load this image for recropping.');
          return;
        }
        originalFile = await imageUrlToFile(sourceUrl, `listing-image-${index + 1}.jpg`);
      }

      setCropQueue((prev) => {
        const existingIndex = prev.findIndex((item) => item.replaceIndex === index);
        if (existingIndex >= 0) {
          const next = [...prev];
          const [existingItem] = next.splice(existingIndex, 1);
          return [existingItem, ...next];
        }

        const reCropSourceUrl = URL.createObjectURL(originalFile);
        const queuedItem = {
          sourceUrl: reCropSourceUrl,
          name: originalFile.name || `listing-image-${index + 1}.jpg`,
          originalFile,
          replaceIndex: index,
          initialCroppedAreaPercentages: savedCropAreas[index] || null,
          cropSessionKey: `${Date.now()}-${index}-${Math.random()}`,
        };
        return [queuedItem, ...prev];
      });
      setOriginalImageFiles((prev) => {
        const next = [...prev];
        next[index] = originalFile;
        return next;
      });
      setCrop({ x: 0, y: 0 });
      setZoom(1);
      setCroppedAreaPercentages(null);
      croppedAreaPercentagesRef.current = null;
      mediaLoadedDimensionsRef.current = null;
      setImageError('');
    } catch {
      setImageError('Unable to recrop this image. Please try replacing it with a new upload.');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setImageError('');
    setFormError('');

    if (hasMissingRequiredFields) {
      return;
    }

    const price = parsePriceInput(formData.price);

    if (imageFiles.length === 0) {
      setImageError('Please upload and crop at least one image');
      return;
    }

    if (hasPendingCrops) {
      setImageError('Please finish cropping all queued images before saving.');
      return;
    }

    const normalizedCategory = (formData.category || '').trim().toLowerCase();
    const isLearningMaterialsCategory =
      normalizedCategory === 'learning materials'
      || normalizedCategory === 'books';

    if (isLearningMaterialsCategory && !formData.courseCode.trim() && !courseCodeContinueConfirmed) {
      setCourseCodeContinueConfirmed(true);
      setCourseCodePrompt(getCourseCodeContinueMessage(true));
      return;
    }

    const compactCourseCode = formData.courseCode.replace(/\s+/g, '');
    if (courseCodeInputError) {
      return;
    }
    const normalizedCourseCode = compactCourseCode
      ? normalizeCourseCodeForDisplay(formData.courseCode)
      : '';

    if (!id) return;

    const isPriceOnly = originalFormData !== null &&
      formData.title === originalFormData.title &&
      formData.description === originalFormData.description &&
      formData.category === originalFormData.category &&
      formData.condition === originalFormData.condition &&
      formData.courseCode === originalFormData.courseCode &&
      imageFiles.every((f) => typeof f === 'string') &&
      imageFiles.length === originalImageUrls.length &&
      imageFiles.every((f, i) => f === originalImageUrls[i]);

    setIsSubmitting(true);

    try {
      const imageUrls = await Promise.all(
        imageFiles.map(async (imageFileOrUrl) => {
          if (typeof imageFileOrUrl === 'string') {
            return imageFileOrUrl;
          }
          const formPayload = new FormData();
          formPayload.append('image', imageFileOrUrl);
          const uploadRes = await fetch('/api/upload', { method: 'POST', body: formPayload });
          if (!uploadRes.ok) throw new Error('Image upload failed');
          const uploadData = await uploadRes.json();
          return uploadData.url;
        })
      );

      await updateListing(id, {
        title: formData.title,
        description: formData.description,
        price,
        category: formData.category,
        condition: formData.condition,
        courseCode: normalizedCourseCode || undefined,
        imageUrls,
        priceOnly: isPriceOnly,
      });
      toast.success('Item updated successfully!');
      setTimeout(() => navigateAfterEdit(), 500);
    } catch (err) {
      setFormError(err.message);
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen py-8 flex items-center justify-center">
        <p className="text-gray-600">Loading...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen py-8">
      {/* Reapproval warning dialog — shown once after item loads, before user can edit */}
      <Dialog open={showReapprovalWarning} onOpenChange={() => {}}>
        <DialogContent className="sm:max-w-md" onInteractOutside={(e) => e.preventDefault()}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0" />
              Editing This Listing
            </DialogTitle>
            <DialogDescription className="pt-1 text-sm text-gray-600 space-y-1">
              <span className="block">If you <strong>only change the price</strong>, your listing stays live immediately — no reapproval needed.</span>
              <span className="block">If you change <strong>anything else</strong> (title, description, category, condition, images, or course code), the listing moves back to <strong>Pending</strong> and requires admin approval before it becomes visible again.</span>
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex gap-2 sm:justify-end">
            <Button variant="outline" onClick={navigateAfterEdit}>
              Go Back
            </Button>
            <Button onClick={() => setShowReapprovalWarning(false)}>
              Continue Editing
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Card>
          <CardHeader className="bg-gradient-to-r from-[#442C8B] to-[#2E1D6A] rounded-t-xl text-center pb-4 pt-6">
            <CardTitle className="text-3xl font-bold text-white">Edit Item</CardTitle>
            <CardDescription className="text-[#B1A5D0]">
              Fill in the fields marked with{' '}
              <span className="text-[#FFD24F] font-semibold" aria-hidden="true">*</span>{' '}
              to update your listing
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-3 [&_label]:text-base [&_label]:font-semibold">
              {/* Title */}
              <div className="space-y-1">
                <Label htmlFor="title">
                  Item Title <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="title"
                  placeholder="e.g., Software Engineering Textbook 10th Edition"
                  value={formData.title}
                  onChange={(e) => handleChange('title', e.target.value)}
                  maxLength={120}
                  required
                />
                <p className="text-xs text-gray-500">{formData.title.length}/120</p>
              </div>

              {/* Description */}
              <div className="space-y-1">
                <Label htmlFor="description">
                  Description <span className="text-red-500">*</span>
                </Label>
                <Textarea
                  id="description"
                  placeholder="Provide detailed information about the item, its condition, and any other relevant details..."
                  value={formData.description}
                  onChange={(e) => handleChange('description', e.target.value)}
                  rows={5}
                  maxLength={1000}
                  required
                />
                <p className="text-xs text-gray-500">{formData.description.length}/1000</p>
              </div>

              {/* Price and Category */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <Label htmlFor="price">
                    Price ($) <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="price"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="0"
                    value={formData.price}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val !== '' && !/^\d*\.?\d*$/.test(val)) return;
                      handleChange('price', val);
                    }}
                    onWheel={blurPriceInputOnWheel}
                    required
                  />
                  <FormErrorAlert message={priceInputError} />
                </div>

                <div className="space-y-1">
                  <Label className="cursor-pointer" onClick={() => document.getElementById('edit-category-trigger')?.click()}>
                    Category <span className="text-red-500">*</span>
                  </Label>
                  <Select value={formData.category} onValueChange={(value) => handleChange('category', value)}>
                    <SelectTrigger id="edit-category-trigger">
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map(cat => (
                        <SelectItem key={cat} value={cat}>
                          {cat}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Condition */}
              <div className="grid grid-cols-1 gap-4">
                <div className="space-y-1">
                  <Label className="cursor-pointer" onClick={() => document.getElementById('edit-condition-trigger')?.click()}>
                    Condition <span className="text-red-500">*</span>
                  </Label>
                  <Select value={formData.condition} onValueChange={(value) => handleChange('condition', value)}>
                    <SelectTrigger id="edit-condition-trigger">
                      <SelectValue placeholder="Select condition" />
                    </SelectTrigger>
                    <SelectContent>
                      {conditions.map(cond => (
                        <SelectItem key={cond} value={cond}>
                          {cond}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Course Code */}
              <div className="space-y-1">
                <Label htmlFor="courseCode">Course Code (Optional)</Label>
                <Input
                  id="courseCode"
                  placeholder="e.g., CSC648 or CSC 648"
                  value={formData.courseCode}
                  onChange={(e) => handleChange('courseCode', e.target.value)}
                  maxLength={COURSE_CODE_MAX_LENGTH}
                />
                <p className="text-xs text-gray-500">
                  {formData.courseCode.length}/{COURSE_CODE_MAX_LENGTH} — letters then digits only (e.g., CSC 648).
                </p>
                <FormErrorAlert message={courseCodeInputError} />
              </div>

              {/* Image Upload */}
              <div className="space-y-1">
                <Label>
                  Upload Images <span className="text-red-500">*</span>
                </Label>
                <p className="text-xs text-gray-500">
                  Add up to {MAX_LISTING_IMAGES} at once, crop each, and reorder. The first image is the main image.
                </p>
                <FormErrorAlert message={imageError} />
                {!currentCropImageUrl && hasPendingCrops && (
                  <Alert className="border-amber-300 bg-amber-50 text-amber-900">
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>
                      You still have {cropQueue.length} image crop{cropQueue.length === 1 ? '' : 's'} queued.
                      Complete or cancel them before saving.
                    </AlertDescription>
                  </Alert>
                )}
                {currentCropImageUrl ? (
                  <div className="space-y-3">
                    <div ref={cropperContainerRef} className="relative w-full h-80 bg-gray-100 rounded-lg overflow-hidden">
                      <Cropper
                        key={currentCropItem?.cropSessionKey || currentCropImageUrl}
                        image={currentCropImageUrl}
                        crop={crop}
                        zoom={zoom}
                        aspect={CROP_ASPECT_RATIO}
                        minZoom={0.5}
                        initialCroppedAreaPercentages={currentCropItem?.initialCroppedAreaPercentages || undefined}
                        onCropChange={setCrop}
                        onZoomChange={setZoom}
                        onCropComplete={handleCropComplete}
                        onMediaLoaded={handleCropperMediaLoaded}
                      />
                    </div>
                    <p className="text-xs text-gray-500">
                      {typeof currentCropItem?.replaceIndex === 'number'
                        ? `Adjusting crop for image ${currentCropItem.replaceIndex + 1}`
                        : `Cropping new upload (${pendingNewCropCount} remaining in queue)`}
                    </p>
                    <div className="space-y-1">
                      <Label htmlFor="imageZoom" className="text-xs text-gray-600">
                        Zoom
                      </Label>
                      <input
                        id="imageZoom"
                        type="range"
                        min="0.5"
                        max="3"
                        step="0.05"
                        value={zoom}
                        onChange={(e) => setZoom(Number(e.target.value))}
                        className="w-full"
                      />
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button type="button" onClick={applyCrop} disabled={isProcessingImage}>
                        {isProcessingImage ? 'Processing…' : 'Apply Crop'}
                      </Button>
                      <Button type="button" variant="outline" onClick={handleUseFullImage} disabled={isProcessingImage}>
                        Use Full Image
                      </Button>
                      <Button type="button" variant="outline" onClick={clearImageSelection}>
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div
                    role="button"
                    tabIndex={0}
                    aria-label="Upload images"
                    onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={handleDrop}
                    onClick={openImagePicker}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openImagePicker(); } }}
                    className={`flex flex-col items-center justify-center w-full h-36 border-2 border-dashed rounded-lg cursor-pointer transition-colors ${
                      isDragging ? 'border-purple-500 bg-purple-50' : 'border-gray-300 bg-gray-50 hover:bg-gray-100'
                    }`}
                  >
                    <ImageIcon className="h-8 w-8 text-gray-400 mb-2" />
                    <p className="text-sm text-gray-600">
                      <span className="font-medium text-purple-600">Click to upload one or more images</span> or drag and drop
                    </p>
                    <p className="text-xs text-gray-400 mt-1">PNG, JPG, GIF, WEBP up to 5 MB</p>
                  </div>
                )}
                {imagePreviews.length > 0 && (
                  <div className="space-y-1">
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                      {imagePreviews.map((previewUrl, index) => (
                        <div
                          key={previewUrl}
                          draggable
                          onDragStart={() => handleThumbDragStart(index)}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={() => handleThumbDrop(index)}
                          onDragEnd={handleThumbDragEnd}
                          className={`relative cursor-move ${draggedImageIndex === index ? 'opacity-60' : ''}`}
                        >
                          <img
                            src={previewUrl}
                            alt={`Listing preview ${index + 1}`}
                            width={1200}
                            height={1200}
                            className="w-full aspect-square object-cover rounded-lg border border-gray-200"
                          />
                          <button
                            type="button"
                            onClick={() => removeCroppedImage(index)}
                            className="absolute top-1 right-1 bg-white rounded-full p-1 shadow hover:shadow-md"
                            aria-label={`Remove image ${index + 1}`}
                          >
                            <X className="h-3 w-3 text-gray-600" />
                          </button>
                          <div className="absolute bottom-1 left-1 right-1 flex gap-1 justify-between items-center">
                            <span className="bg-white/95 rounded px-2 py-1 text-[10px]">
                              {index === 0 ? 'Main image' : `Image ${index + 1}`}
                            </span>
                            <div className="flex gap-1">
                              <button
                                type="button"
                                onClick={() => adjustCropForImage(index)}
                                className="bg-[#442C8B] text-white rounded px-2 py-1 text-[10px] font-semibold shadow-md hover:bg-[#2E1D6A] border border-white/40"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => setMainImage(index)}
                                disabled={index === 0}
                                className="bg-white/95 rounded px-2 py-1 text-[10px] disabled:opacity-40"
                              >
                                Set Main
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      {imageFiles.length < MAX_LISTING_IMAGES && (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={openImagePicker}
                        >
                          Add Another Image
                        </Button>
                      )}
                      <Button type="button" variant="ghost" onClick={clearAllImages}>
                        Remove All
                      </Button>
                    </div>
                  </div>
                )}
                <input
                  ref={imageFileInputRef}
                  id="editImageFileInput"
                  type="file"
                  multiple
                  accept="image/jpeg,image/jpg,image/png,image/gif,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    queueImagesForCropping(e.target.files);
                    if (imageFileInputRef.current) {
                      imageFileInputRef.current.value = '';
                    }
                  }}
                />
              </div>

              <FormErrorAlert message={formError} />

              <FormErrorAlert message={requiredFieldsMessage} />

              <FormErrorAlert message={courseCodePrompt} />

              <div className="flex gap-4">
                <div className="flex-1">
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    onClick={() => {
                      navigateAfterEdit();
                    }}
                  >
                    Cancel
                  </Button>
                </div>
                <div className={`relative flex-1 group ${saveDisabledReason ? 'cursor-not-allowed' : ''}`}>
                  <Button
                    type="submit"
                    disabled={isSaveDisabled}
                    className={`w-full ${(hasMissingRequiredFields || priceInputError || courseCodeInputError) ? 'blur-[0.4px] opacity-70 pointer-events-none' : ''}`}
                  >
                  {isSubmitting ? (
                    'Saving…'
                  ) : isProcessingImage ? (
                    'Processing Image…'
                  ) : hasPendingCrops ? (
                    'Finish Cropping'
                  ) : (
                    <>
                      <Save className="h-4 w-4 mr-2" />
                      Save Changes
                    </>
                  )}
                  </Button>
                  {saveDisabledReason && (
                    <span className="pointer-events-none absolute left-1/2 top-full z-10 mt-2 hidden -translate-x-1/2 rounded bg-gray-900 px-2 py-1 text-xs text-white shadow-md group-hover:block">
                      {saveDisabledReason}
                    </span>
                  )}
                </div>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
