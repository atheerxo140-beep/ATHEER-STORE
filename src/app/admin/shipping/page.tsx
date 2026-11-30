'use client';

import React, { useState, useEffect } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { ShippingZone } from '@/types';
import { GovernorateInfo, defaultEgyptianShippingZones, EGYPTIAN_GOVERNORATES } from '@/data/shippingZones';
import { adminFetch } from '@/lib/adminAuthClient';
import {
  Truck,
  MapPin,
  Edit2,
  Check,
  X,
  RefreshCw,
  AlertCircle,
  Clock,
  ShieldCheck,
  DollarSign,
  Plus,
  Trash2,
  ArrowRightLeft,
  Sparkles,
  Building,
} from 'lucide-react';

export default function AdminShippingPage() {
  const { language, isRtl } = useLanguage();
  const isAr = language === 'ar';

  const [zones, setZones] = useState<ShippingZone[]>(defaultEgyptianShippingZones);
  const [governorates, setGovernorates] = useState<GovernorateInfo[]>(EGYPTIAN_GOVERNORATES);
  const [loading, setLoading] = useState(false);
  const [editingZoneId, setEditingZoneId] = useState<string | null>(null);
  const [editFormData, setEditFormData] = useState<Partial<ShippingZone>>({});
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  // City Management Modals & State
  const [isAddCityOpen, setIsAddCityOpen] = useState(false);
  const [addCityZoneId, setAddCityZoneId] = useState<string>('');
  const [newCityNameAr, setNewCityNameAr] = useState('');
  const [newCityNameEn, setNewCityNameEn] = useState('');

  const [isEditCityOpen, setIsEditCityOpen] = useState(false);
  const [editingCity, setEditingCity] = useState<GovernorateInfo | null>(null);
  const [editCityNameAr, setEditCityNameAr] = useState('');
  const [editCityNameEn, setEditCityNameEn] = useState('');
  const [editCityZoneId, setEditCityZoneId] = useState('');

  // Add Zone Modal State
  const [isAddZoneOpen, setIsAddZoneOpen] = useState(false);
  const [newZoneNameAr, setNewZoneNameAr] = useState('');
  const [newZoneNameEn, setNewZoneNameEn] = useState('');
  const [newZoneBaseFee, setNewZoneBaseFee] = useState<number>(70);
  const [newZoneFreeMin, setNewZoneFreeMin] = useState<number>(2000);
  const [newZoneDaysAr, setNewZoneDaysAr] = useState('تقديري ٢-٣ أيام عمل');
  const [newZoneDaysEn, setNewZoneDaysEn] = useState('2-3 Business Days');

  const fetchShippingZones = async () => {
    if (zones.length === 0) setLoading(true);
    try {
      const res = await adminFetch('/api/admin/shipping');
      const data = await res.json();
      if (data.success) {
        setZones(data.zones);
        setGovernorates(data.governorates || []);
      }
    } catch (err) {
      console.error('Failed to load shipping zones:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchShippingZones();
  }, []);

  const handleStartEdit = (zone: ShippingZone) => {
    setEditingZoneId(zone.id);
    setEditFormData({
      baseFee: zone.baseFee,
      freeShippingThreshold: zone.freeShippingThreshold,
      estimatedDaysEn: zone.estimatedDaysEn,
      estimatedDaysAr: zone.estimatedDaysAr,
      isActive: zone.isActive,
      nameAr: zone.nameAr,
      nameEn: zone.nameEn,
    });
  };

  const handleCancelEdit = () => {
    setEditingZoneId(null);
    setEditFormData({});
  };

  const handleSaveZone = async (zoneId: string) => {
    setSaving(true);
    try {
      const res = await adminFetch('/api/admin/shipping', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          zoneId,
          ...editFormData,
        }),
      });

      const data = await res.json();
      if (data.success) {
        setFeedbackMsg({
          type: 'success',
          text: isAr ? 'تم تحديث أسعار وشروط الشحن بنجاح في السحابة' : 'Shipping zone updated successfully in cloud',
        });
        setEditingZoneId(null);
        fetchShippingZones();
        setTimeout(() => setFeedbackMsg(null), 3500);
      } else {
        setFeedbackMsg({ type: 'error', text: data.error || 'Failed to update zone' });
      }
    } catch (err: any) {
      setFeedbackMsg({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (zone: ShippingZone) => {
    try {
      const res = await adminFetch('/api/admin/shipping', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          zoneId: zone.id,
          isActive: !zone.isActive,
        }),
      });
      const data = await res.json();
      if (data.success) {
        fetchShippingZones();
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Add City Handler
  const handleOpenAddCity = (zoneId: string) => {
    setAddCityZoneId(zoneId);
    setNewCityNameAr('');
    setNewCityNameEn('');
    setIsAddCityOpen(true);
  };

  const handleSubmitAddCity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCityNameAr.trim() || !addCityZoneId) return;

    setSaving(true);
    try {
      const res = await adminFetch('/api/admin/shipping', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'ADD_CITY',
          nameAr: newCityNameAr.trim(),
          nameEn: newCityNameEn.trim() || newCityNameAr.trim(),
          zoneId: addCityZoneId,
        }),
      });

      const data = await res.json();
      if (data.success) {
        setFeedbackMsg({
          type: 'success',
          text: isAr ? `تمت إضافة المدينة "${newCityNameAr}" إلى المنطقة بنجاح!` : `City added successfully!`,
        });
        setIsAddCityOpen(false);
        setNewCityNameAr('');
        setNewCityNameEn('');
        fetchShippingZones();
        setTimeout(() => setFeedbackMsg(null), 3500);
      } else {
        setFeedbackMsg({ type: 'error', text: data.error || 'فشلت إضافة المدينة' });
      }
    } catch (err: any) {
      setFeedbackMsg({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  // Edit City Handler
  const handleOpenEditCity = (city: GovernorateInfo) => {
    setEditingCity(city);
    setEditCityNameAr(city.nameAr);
    setEditCityNameEn(city.nameEn);
    setEditCityZoneId(city.zoneId);
    setIsEditCityOpen(true);
  };

  const handleSubmitEditCity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCity || !editCityNameAr.trim()) return;

    setSaving(true);
    try {
      const res = await adminFetch('/api/admin/shipping', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'UPDATE_CITY',
          cityId: editingCity.id,
          nameAr: editCityNameAr.trim(),
          nameEn: editCityNameEn.trim(),
          zoneId: editCityZoneId,
        }),
      });

      const data = await res.json();
      if (data.success) {
        setFeedbackMsg({
          type: 'success',
          text: isAr ? 'تم تعديل بيانات المدينة بنجاح!' : 'City details updated successfully!',
        });
        setIsEditCityOpen(false);
        setEditingCity(null);
        fetchShippingZones();
        setTimeout(() => setFeedbackMsg(null), 3500);
      } else {
        setFeedbackMsg({ type: 'error', text: data.error || 'فشل تعديل المدينة' });
      }
    } catch (err: any) {
      setFeedbackMsg({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  // Delete City Handler
  const handleDeleteCity = async (city: GovernorateInfo) => {
    if (!confirm(isAr ? `هل أنت متأكد من حذف أو استبعاد مدينة "${city.nameAr}" من نطاق التوصيل؟` : `Remove city "${city.nameEn}" from shipping?`)) {
      return;
    }

    try {
      const res = await adminFetch(`/api/admin/shipping?cityId=${encodeURIComponent(city.id)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (data.success) {
        setFeedbackMsg({
          type: 'success',
          text: isAr ? `تم حذف مدينة "${city.nameAr}" بنجاح!` : `City removed successfully!`,
        });
        fetchShippingZones();
        setTimeout(() => setFeedbackMsg(null), 3500);
      } else {
        setFeedbackMsg({ type: 'error', text: data.error || 'فشل حذف المدينة' });
      }
    } catch (err: any) {
      setFeedbackMsg({ type: 'error', text: err.message });
    }
  };

  // Add Zone Handler
  const handleSubmitAddZone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newZoneNameAr.trim()) return;

    setSaving(true);
    try {
      const res = await adminFetch('/api/admin/shipping', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'ADD_ZONE',
          nameAr: newZoneNameAr.trim(),
          nameEn: newZoneNameEn.trim() || newZoneNameAr.trim(),
          baseFee: Number(newZoneBaseFee),
          freeShippingThreshold: Number(newZoneFreeMin),
          estimatedDaysAr: newZoneDaysAr.trim(),
          estimatedDaysEn: newZoneDaysEn.trim(),
        }),
      });

      const data = await res.json();
      if (data.success) {
        setFeedbackMsg({
          type: 'success',
          text: isAr ? 'تمت إضافة نطاق الشحن الجديد بنجاح!' : 'New shipping zone created successfully!',
        });
        setIsAddZoneOpen(false);
        setNewZoneNameAr('');
        setNewZoneNameEn('');
        fetchShippingZones();
        setTimeout(() => setFeedbackMsg(null), 3500);
      } else {
        setFeedbackMsg({ type: 'error', text: data.error || 'فشلت إضافة النطاق' });
      }
    } catch (err: any) {
      setFeedbackMsg({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  // Delete Zone Handler
  const handleDeleteZone = async (zone: ShippingZone) => {
    if (!confirm(isAr ? `هل أنت متأكد من حذف منطقة الشحن بالكامل "${zone.nameAr}"؟` : `Delete shipping zone "${zone.nameEn}" entirely?`)) {
      return;
    }

    try {
      const res = await adminFetch(`/api/admin/shipping?zoneId=${encodeURIComponent(zone.id)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (data.success) {
        setFeedbackMsg({
          type: 'success',
          text: isAr ? 'تم حذف منطقة الشحن بنجاح!' : 'Shipping zone deleted successfully!',
        });
        fetchShippingZones();
        setTimeout(() => setFeedbackMsg(null), 3500);
      } else {
        setFeedbackMsg({ type: 'error', text: data.error || 'فشل حذف المنطقة' });
      }
    } catch (err: any) {
      setFeedbackMsg({ type: 'error', text: err.message });
    }
  };

  return (
    <div className="space-y-8 font-sans">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-brand-border">
        <div>
          <div className="flex items-center space-x-2 rtl:space-x-reverse text-xs font-mono text-brand-gold uppercase tracking-widest mb-1">
            <Truck className="w-4 h-4 text-brand-gold" />
            <span>{isAr ? 'شحن المحافظات والمدن' : 'Logistics & Delivery Zones'}</span>
          </div>
          <h1 className="text-2xl lg:text-3xl font-black tracking-tight text-brand-ivory font-serif">
            {isAr ? 'إدارة مناطق الشحن والتوصيل والمدن' : 'Shipping Zones & Cities Management'}
          </h1>
          <p className="text-xs text-brand-cream/60 mt-1">
            {isAr
              ? 'إضافة وحذف وتعديل المدن والمحافظات، تكوين رسوم التوصيل، وحد الشحن المجاني، ومواعيد التسليم التقديرية'
              : 'Add, remove, and rename cities/governorates, set base courier fees, thresholds, and delivery days'}
          </p>
        </div>

        <div className="flex items-center space-x-3 rtl:space-x-reverse">
          <button
            onClick={() => setIsAddZoneOpen(true)}
            className="flex items-center space-x-2 rtl:space-x-reverse bg-brand-gold text-brand-black px-4 py-2.5 text-xs font-mono font-bold tracking-widest uppercase hover:bg-brand-gold-light transition-colors shadow-gold rounded-sm"
          >
            <Plus className="w-4 h-4" />
            <span>{isAr ? 'إضافة نطاق شحن جديد' : 'Add New Zone'}</span>
          </button>
          <button
            onClick={fetchShippingZones}
            className="p-2.5 bg-brand-charcoal border border-brand-border text-brand-cream/80 hover:text-brand-gold hover:border-brand-gold/40 transition-colors rounded-sm"
            title={isAr ? 'تحديث الكتالوج' : 'Refresh'}
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Feedback Toast */}
      {feedbackMsg && (
        <div
          className={`p-4 rounded-sm border flex items-center justify-between text-xs font-mono transition-all ${
            feedbackMsg.type === 'success'
              ? 'bg-emerald-950/40 border-emerald-500/50 text-emerald-400'
              : 'bg-rose-950/40 border-rose-500/50 text-rose-400'
          }`}
        >
          <div className="flex items-center space-x-2 rtl:space-x-reverse">
            {feedbackMsg.type === 'success' ? <Check className="w-4 h-4 text-emerald-400" /> : <AlertCircle className="w-4 h-4 text-rose-400" />}
            <span>{feedbackMsg.text}</span>
          </div>
          <button onClick={() => setFeedbackMsg(null)} className="text-brand-cream/50 hover:text-brand-ivory">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Rules Notice */}
      <div className="bg-brand-stone/30 border border-brand-gold/30 p-4 rounded-sm flex items-start space-x-3 rtl:space-x-reverse">
        <ShieldCheck className="w-5 h-5 text-brand-gold flex-shrink-0 mt-0.5" />
        <div className="text-xs font-mono text-brand-cream/80 leading-relaxed">
          <span className="text-brand-gold font-bold">
            {isAr ? 'التحكم الكامل في المدن والمناطق: ' : 'Complete City & Zone Control: '}
          </span>
          {isAr
            ? 'يمكنك الآن إضافة أي مدينة أو مركز جديد، تعديل الاسم، نقله لمنطقة أخرى، أو حذفه بنقرة واحدة. التعديلات تنعكس فوراً للعملاء في صفحة إتمام الطلب (Checkout).'
            : 'You can now add, edit, or delete any city/governorate. All changes persist permanently and reflect instantly in checkout.'}
        </div>
      </div>

      {/* Zones List */}
      <div className="space-y-6">
        {loading && zones.length === 0 ? (
          <div className="bg-brand-charcoal border border-brand-border/80 p-12 text-center text-brand-cream/50 font-mono text-xs">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-brand-gold" />
            {isAr ? 'جاري تحميل مناطق الشحن والمدن...' : 'Loading shipping zones & cities...'}
          </div>
        ) : (
          zones.map((zone) => {
            const isEditing = editingZoneId === zone.id;
            const coveredGovs = governorates.filter((g) => g.zoneId === zone.id);

            return (
              <div
                key={zone.id}
                className={`bg-brand-charcoal border transition-all rounded-sm p-6 space-y-5 ${
                  zone.isActive ? 'border-brand-border/80' : 'border-brand-border/40 opacity-70'
                }`}
              >
                {/* Zone Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-brand-border/60">
                  <div className="space-y-1">
                    <div className="flex items-center space-x-2 rtl:space-x-reverse">
                      <h3 className="font-serif font-black text-lg text-brand-ivory">
                        {isAr ? zone.nameAr : zone.nameEn}
                      </h3>
                      {zone.isActive ? (
                        <span className="px-2 py-0.5 bg-emerald-950/60 text-emerald-400 border border-emerald-500/40 text-[9px] font-mono rounded-xs font-bold">
                          {isAr ? 'نشط' : 'Active Zone'}
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 bg-rose-950/60 text-rose-400 border border-rose-500/40 text-[9px] font-mono rounded-xs font-bold">
                          {isAr ? 'معطل' : 'Disabled'}
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] font-mono text-brand-gold uppercase tracking-wider">
                      {isAr ? 'رمز المنطقة:' : 'Zone ID:'} {zone.id}
                    </div>
                  </div>

                  <div className="flex items-center space-x-2 rtl:space-x-reverse">
                    <button
                      onClick={() => handleToggleActive(zone)}
                      className={`px-3 py-1.5 text-xs font-mono uppercase tracking-wider rounded-xs border transition-colors ${
                        zone.isActive
                          ? 'border-brand-border text-brand-cream/70 hover:text-rose-400 hover:border-rose-500/40'
                          : 'border-emerald-500/40 text-emerald-400 hover:bg-emerald-950/40'
                      }`}
                    >
                      {zone.isActive
                        ? isAr ? 'تعطيل المنطقة' : 'Disable'
                        : isAr ? 'تفعيل المنطقة' : 'Enable'}
                    </button>
                    {!isEditing && (
                      <button
                        onClick={() => handleStartEdit(zone)}
                        className="px-3 py-1.5 bg-brand-stone border border-brand-border text-brand-gold hover:border-brand-gold rounded-xs text-xs font-mono flex items-center space-x-1 rtl:space-x-reverse"
                      >
                        <Edit2 className="w-3 h-3" />
                        <span>{isAr ? 'تعديل الرسوم' : 'Edit Rates'}</span>
                      </button>
                    )}
                    <button
                      onClick={() => handleDeleteZone(zone)}
                      className="p-1.5 border border-brand-border text-brand-cream/40 hover:text-rose-400 hover:border-rose-500/50 rounded-xs transition-colors"
                      title={isAr ? 'حذف هذا النطاق بالكامل' : 'Delete Zone'}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Edit Form OR View Details */}
                {isEditing ? (
                  <div className="bg-brand-stone/40 p-4 border border-brand-gold/40 rounded-sm space-y-4 font-mono text-xs">
                    <div className="text-[10px] font-bold text-brand-gold uppercase tracking-widest">
                      {isAr ? 'تعديل أسعار الشحن ومواعيد التسليم' : 'Modify Courier Fees & Estimates'}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      <div>
                        <label className="block text-brand-cream/80 mb-1">
                          {isAr ? 'سعر الشحن الأساسي (EGP) *' : 'Base Fee (EGP) *'}
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={editFormData.baseFee ?? zone.baseFee}
                          onChange={(e) =>
                            setEditFormData({ ...editFormData, baseFee: Number(e.target.value) })
                          }
                          className="w-full bg-brand-charcoal border border-brand-border px-3 py-2 text-brand-ivory rounded-sm focus:border-brand-gold focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-brand-cream/80 mb-1">
                          {isAr ? 'حد الشحن المجاني (EGP) *' : 'Free Shipping Min (EGP) *'}
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={editFormData.freeShippingThreshold ?? zone.freeShippingThreshold}
                          onChange={(e) =>
                            setEditFormData({
                              ...editFormData,
                              freeShippingThreshold: Number(e.target.value),
                            })
                          }
                          className="w-full bg-brand-charcoal border border-brand-border px-3 py-2 text-brand-ivory rounded-sm focus:border-brand-gold focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-brand-cream/80 mb-1">
                          {isAr ? 'مدة التوصيل التقديرية (عربي)' : 'Estimated Days (Arabic)'}
                        </label>
                        <input
                          type="text"
                          value={editFormData.estimatedDaysAr ?? zone.estimatedDaysAr}
                          onChange={(e) =>
                            setEditFormData({ ...editFormData, estimatedDaysAr: e.target.value })
                          }
                          className="w-full bg-brand-charcoal border border-brand-border px-3 py-2 text-brand-ivory rounded-sm focus:border-brand-gold focus:outline-none text-right"
                        />
                      </div>

                      <div>
                        <label className="block text-brand-cream/80 mb-1">
                          {isAr ? 'مدة التوصيل التقديرية (إنجليزي)' : 'Estimated Days (English)'}
                        </label>
                        <input
                          type="text"
                          value={editFormData.estimatedDaysEn ?? zone.estimatedDaysEn}
                          onChange={(e) =>
                            setEditFormData({ ...editFormData, estimatedDaysEn: e.target.value })
                          }
                          className="w-full bg-brand-charcoal border border-brand-border px-3 py-2 text-brand-ivory rounded-sm focus:border-brand-gold focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-end space-x-2 rtl:space-x-reverse pt-2">
                      <button
                        onClick={handleCancelEdit}
                        className="px-3.5 py-1.5 border border-brand-border text-brand-cream/80 hover:text-brand-ivory rounded-xs"
                      >
                        {isAr ? 'إلغاء' : 'Cancel'}
                      </button>
                      <button
                        disabled={saving}
                        onClick={() => handleSaveZone(zone.id)}
                        className="px-5 py-1.5 bg-brand-gold text-brand-black font-bold uppercase rounded-xs hover:bg-brand-gold-light shadow-gold"
                      >
                        {saving ? (isAr ? 'جاري الحفظ...' : 'Saving...') : (isAr ? 'حفظ الأسعار' : 'Save Rates')}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 font-mono text-xs">
                    <div className="bg-brand-stone/30 p-3 rounded-xs border border-brand-border/40">
                      <div className="text-[10px] text-brand-cream/50 uppercase">
                        {isAr ? 'سعر الشحن' : 'Base Fee'}
                      </div>
                      <div className="text-base font-bold text-brand-gold mt-0.5">
                        {zone.baseFee} EGP
                      </div>
                    </div>

                    <div className="bg-brand-stone/30 p-3 rounded-xs border border-brand-border/40">
                      <div className="text-[10px] text-brand-cream/50 uppercase">
                        {isAr ? 'شحن مجاني عند طلب أكثر من' : 'Free Shipping Over'}
                      </div>
                      <div className="text-base font-bold text-brand-ivory mt-0.5">
                        {zone.freeShippingThreshold} EGP
                      </div>
                    </div>

                    <div className="bg-brand-stone/30 p-3 rounded-xs border border-brand-border/40">
                      <div className="text-[10px] text-brand-cream/50 uppercase">
                        {isAr ? 'مدة التوصيل' : 'Delivery Speed'}
                      </div>
                      <div className="text-xs font-semibold text-brand-ivory mt-0.5">
                        {isAr ? zone.estimatedDaysAr : zone.estimatedDaysEn}
                      </div>
                    </div>

                    <div className="bg-brand-stone/30 p-3 rounded-xs border border-brand-border/40">
                      <div className="text-[10px] text-brand-cream/50 uppercase">
                        {isAr ? 'الدفع عند الاستلام' : 'Payment Method'}
                      </div>
                      <div className="text-xs font-bold text-emerald-400 mt-0.5">
                        COD Available ✓
                      </div>
                    </div>
                  </div>
                )}

                {/* Cities & Governorates Management in this Zone */}
                <div className="pt-2 border-t border-brand-border/40 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-mono text-brand-cream/80 flex items-center space-x-1.5 rtl:space-x-reverse">
                      <Building className="w-3.5 h-3.5 text-brand-gold" />
                      <span className="font-bold text-brand-ivory">
                        {isAr
                          ? `المدن والمحافظات التابعة لهذا النطاق (${coveredGovs.length}):`
                          : `Covered Cities & Governorates (${coveredGovs.length}):`}
                      </span>
                    </div>

                    <button
                      onClick={() => handleOpenAddCity(zone.id)}
                      className="px-2.5 py-1 bg-brand-gold/15 text-brand-gold border border-brand-gold/40 hover:bg-brand-gold hover:text-brand-black transition-colors rounded-xs text-[11px] font-mono font-bold flex items-center space-x-1 rtl:space-x-reverse"
                    >
                      <Plus className="w-3 h-3" />
                      <span>{isAr ? 'إضافة مدينة / محافظة' : 'Add City'}</span>
                    </button>
                  </div>

                  {coveredGovs.length === 0 ? (
                    <div className="p-3 bg-brand-stone/20 border border-dashed border-brand-border/60 text-center rounded-xs text-xs text-brand-cream/40 font-mono">
                      {isAr ? 'لا توجد مدن مضافة لهذا النطاق بعد. انقر على "إضافة مدينة" لإدراج مدن.' : 'No cities assigned yet.'}
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {coveredGovs.map((gov) => (
                        <div
                          key={gov.id}
                          className="group px-2.5 py-1.5 bg-brand-stone text-brand-cream border border-brand-border/70 hover:border-brand-gold/60 text-xs font-mono rounded-xs flex items-center space-x-2 rtl:space-x-reverse transition-colors"
                        >
                          <MapPin className="w-3 h-3 text-brand-gold/70 group-hover:text-brand-gold" />
                          <span className="font-bold text-brand-ivory">{isAr ? gov.nameAr : gov.nameEn}</span>
                          {gov.nameEn && gov.nameEn !== gov.nameAr && (
                            <span className="text-[10px] text-brand-cream/40 hidden sm:inline">({gov.nameEn})</span>
                          )}

                          {/* Action Buttons: Edit and Delete */}
                          <div className="flex items-center space-x-1 rtl:space-x-reverse opacity-70 group-hover:opacity-100 transition-opacity">
                            <button
                              onClick={() => handleOpenEditCity(gov)}
                              className="p-1 hover:text-brand-gold transition-colors text-brand-cream/60"
                              title={isAr ? 'تعديل اسم أو منطقة المدينة' : 'Edit city'}
                            >
                              <Edit2 className="w-3 h-3" />
                            </button>
                            <button
                              onClick={() => handleDeleteCity(gov)}
                              className="p-1 hover:text-rose-400 transition-colors text-brand-cream/60"
                              title={isAr ? 'حذف المدينة من هذا النطاق' : 'Remove city'}
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Modal: Add City */}
      {isAddCityOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-brand-charcoal border border-brand-gold/60 p-6 rounded-sm max-w-md w-full space-y-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-brand-border">
              <div className="flex items-center space-x-2 rtl:space-x-reverse">
                <MapPin className="w-4 h-4 text-brand-gold" />
                <h3 className="font-serif font-bold text-brand-ivory text-base">
                  {isAr ? 'إضافة مدينة أو محافظة جديدة' : 'Add New City / Governorate'}
                </h3>
              </div>
              <button
                onClick={() => setIsAddCityOpen(false)}
                className="text-brand-cream/60 hover:text-brand-ivory"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitAddCity} className="space-y-4 font-mono text-xs">
              <div>
                <label className="block text-brand-cream/80 mb-1">
                  {isAr ? 'اسم المدينة / المحافظة (بالعربي) *' : 'City Name (Arabic) *'}
                </label>
                <input
                  type="text"
                  required
                  placeholder={isAr ? 'مثال: الشيخ زايد، العاشر من رمضان، أسوان...' : 'e.g. Sheikh Zayed'}
                  value={newCityNameAr}
                  onChange={(e) => setNewCityNameAr(e.target.value)}
                  className="w-full bg-brand-stone/60 border border-brand-border px-3 py-2.5 text-brand-ivory rounded-sm focus:border-brand-gold focus:outline-none text-right font-sans"
                />
              </div>

              <div>
                <label className="block text-brand-cream/80 mb-1">
                  {isAr ? 'اسم المدينة (بالإنجليزي) (اختياري)' : 'City Name (English) (Optional)'}
                </label>
                <input
                  type="text"
                  placeholder="e.g. Sheikh Zayed"
                  value={newCityNameEn}
                  onChange={(e) => setNewCityNameEn(e.target.value)}
                  className="w-full bg-brand-stone/60 border border-brand-border px-3 py-2.5 text-brand-ivory rounded-sm focus:border-brand-gold focus:outline-none font-sans"
                />
              </div>

              <div>
                <label className="block text-brand-cream/80 mb-1">
                  {isAr ? 'نطاق الشحن المخصص له *' : 'Target Shipping Zone *'}
                </label>
                <select
                  value={addCityZoneId}
                  onChange={(e) => setAddCityZoneId(e.target.value)}
                  className="w-full bg-brand-stone/60 border border-brand-border px-3 py-2.5 text-brand-ivory rounded-sm focus:border-brand-gold focus:outline-none font-sans"
                >
                  {zones.map((z) => (
                    <option key={z.id} value={z.id}>
                      {isAr ? z.nameAr : z.nameEn} ({z.baseFee} EGP)
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end space-x-2 rtl:space-x-reverse pt-3 border-t border-brand-border">
                <button
                  type="button"
                  onClick={() => setIsAddCityOpen(false)}
                  className="px-4 py-2 border border-brand-border text-brand-cream/80 hover:text-brand-ivory rounded-xs"
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-brand-gold text-brand-black font-bold uppercase rounded-xs hover:bg-brand-gold-light shadow-gold"
                >
                  {saving ? (isAr ? 'جاري الحفظ...' : 'Saving...') : (isAr ? 'إضافة وحفظ' : 'Add City')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Edit City */}
      {isEditCityOpen && editingCity && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-brand-charcoal border border-brand-gold/60 p-6 rounded-sm max-w-md w-full space-y-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-brand-border">
              <div className="flex items-center space-x-2 rtl:space-x-reverse">
                <Edit2 className="w-4 h-4 text-brand-gold" />
                <h3 className="font-serif font-bold text-brand-ivory text-base">
                  {isAr ? `تعديل مدينة: ${editingCity.nameAr}` : `Edit City: ${editingCity.nameEn}`}
                </h3>
              </div>
              <button
                onClick={() => setIsEditCityOpen(false)}
                className="text-brand-cream/60 hover:text-brand-ivory"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitEditCity} className="space-y-4 font-mono text-xs">
              <div>
                <label className="block text-brand-cream/80 mb-1">
                  {isAr ? 'اسم المدينة / المحافظة (بالعربي) *' : 'City Name (Arabic) *'}
                </label>
                <input
                  type="text"
                  required
                  value={editCityNameAr}
                  onChange={(e) => setEditCityNameAr(e.target.value)}
                  className="w-full bg-brand-stone/60 border border-brand-border px-3 py-2.5 text-brand-ivory rounded-sm focus:border-brand-gold focus:outline-none text-right font-sans"
                />
              </div>

              <div>
                <label className="block text-brand-cream/80 mb-1">
                  {isAr ? 'اسم المدينة (بالإنجليزي)' : 'City Name (English)'}
                </label>
                <input
                  type="text"
                  value={editCityNameEn}
                  onChange={(e) => setEditCityNameEn(e.target.value)}
                  className="w-full bg-brand-stone/60 border border-brand-border px-3 py-2.5 text-brand-ivory rounded-sm focus:border-brand-gold focus:outline-none font-sans"
                />
              </div>

              <div>
                <label className="block text-brand-cream/80 mb-1">
                  {isAr ? 'نقل إلى نطاق شحن آخر' : 'Move to Shipping Zone'}
                </label>
                <select
                  value={editCityZoneId}
                  onChange={(e) => setEditCityZoneId(e.target.value)}
                  className="w-full bg-brand-stone/60 border border-brand-border px-3 py-2.5 text-brand-ivory rounded-sm focus:border-brand-gold focus:outline-none font-sans"
                >
                  {zones.map((z) => (
                    <option key={z.id} value={z.id}>
                      {isAr ? z.nameAr : z.nameEn} ({z.baseFee} EGP)
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end space-x-2 rtl:space-x-reverse pt-3 border-t border-brand-border">
                <button
                  type="button"
                  onClick={() => setIsEditCityOpen(false)}
                  className="px-4 py-2 border border-brand-border text-brand-cream/80 hover:text-brand-ivory rounded-xs"
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-brand-gold text-brand-black font-bold uppercase rounded-xs hover:bg-brand-gold-light shadow-gold"
                >
                  {saving ? (isAr ? 'جاري الحفظ...' : 'Saving...') : (isAr ? 'حفظ التعديلات' : 'Save Changes')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Add New Zone */}
      {isAddZoneOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-brand-charcoal border border-brand-gold/60 p-6 rounded-sm max-w-lg w-full space-y-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-brand-border">
              <div className="flex items-center space-x-2 rtl:space-x-reverse">
                <Truck className="w-5 h-5 text-brand-gold" />
                <h3 className="font-serif font-bold text-brand-ivory text-base">
                  {isAr ? 'إضافة نطاق شحن جديد بالكامل' : 'Create New Shipping Zone'}
                </h3>
              </div>
              <button
                onClick={() => setIsAddZoneOpen(false)}
                className="text-brand-cream/60 hover:text-brand-ivory"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitAddZone} className="space-y-4 font-mono text-xs">
              <div>
                <label className="block text-brand-cream/80 mb-1">
                  {isAr ? 'اسم النطاق بالعربي *' : 'Zone Name (Arabic) *'}
                </label>
                <input
                  type="text"
                  required
                  placeholder={isAr ? 'مثال: مدن البحر الأحمر وسيناء' : 'e.g. Red Sea & Sinai'}
                  value={newZoneNameAr}
                  onChange={(e) => setNewZoneNameAr(e.target.value)}
                  className="w-full bg-brand-stone/60 border border-brand-border px-3 py-2.5 text-brand-ivory rounded-sm focus:border-brand-gold focus:outline-none text-right font-sans"
                />
              </div>

              <div>
                <label className="block text-brand-cream/80 mb-1">
                  {isAr ? 'اسم النطاق بالإنجليزي (اختياري)' : 'Zone Name (English)'}
                </label>
                <input
                  type="text"
                  placeholder="e.g. Red Sea & Sinai"
                  value={newZoneNameEn}
                  onChange={(e) => setNewZoneNameEn(e.target.value)}
                  className="w-full bg-brand-stone/60 border border-brand-border px-3 py-2.5 text-brand-ivory rounded-sm focus:border-brand-gold focus:outline-none font-sans"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-brand-cream/80 mb-1">
                    {isAr ? 'سعر الشحن (EGP) *' : 'Base Fee (EGP) *'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={newZoneBaseFee}
                    onChange={(e) => setNewZoneBaseFee(Number(e.target.value))}
                    className="w-full bg-brand-stone/60 border border-brand-border px-3 py-2 text-brand-ivory rounded-sm focus:border-brand-gold focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-brand-cream/80 mb-1">
                    {isAr ? 'حد الشحن المجاني (EGP) *' : 'Free Shipping Min *'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={newZoneFreeMin}
                    onChange={(e) => setNewZoneFreeMin(Number(e.target.value))}
                    className="w-full bg-brand-stone/60 border border-brand-border px-3 py-2 text-brand-ivory rounded-sm focus:border-brand-gold focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-brand-cream/80 mb-1">
                    {isAr ? 'مدة التوصيل (عربي)' : 'Delivery Speed (Arabic)'}
                  </label>
                  <input
                    type="text"
                    value={newZoneDaysAr}
                    onChange={(e) => setNewZoneDaysAr(e.target.value)}
                    className="w-full bg-brand-stone/60 border border-brand-border px-3 py-2 text-brand-ivory rounded-sm focus:border-brand-gold focus:outline-none text-right font-sans"
                  />
                </div>

                <div>
                  <label className="block text-brand-cream/80 mb-1">
                    {isAr ? 'مدة التوصيل (إنجليزي)' : 'Delivery Speed (English)'}
                  </label>
                  <input
                    type="text"
                    value={newZoneDaysEn}
                    onChange={(e) => setNewZoneDaysEn(e.target.value)}
                    className="w-full bg-brand-stone/60 border border-brand-border px-3 py-2 text-brand-ivory rounded-sm focus:border-brand-gold focus:outline-none font-sans"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end space-x-2 rtl:space-x-reverse pt-3 border-t border-brand-border">
                <button
                  type="button"
                  onClick={() => setIsAddZoneOpen(false)}
                  className="px-4 py-2 border border-brand-border text-brand-cream/80 hover:text-brand-ivory rounded-xs"
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-brand-gold text-brand-black font-bold uppercase rounded-xs hover:bg-brand-gold-light shadow-gold"
                >
                  {saving ? (isAr ? 'جاري الإنشاء...' : 'Creating...') : (isAr ? 'إنشاء النطاق' : 'Create Zone')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
