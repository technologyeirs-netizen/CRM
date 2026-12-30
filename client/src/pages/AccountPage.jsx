import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FiFileText,
  FiCreditCard,
  FiTruck,
  FiSettings,
  FiArrowRight,
  FiBarChart2,
  FiClipboard,
} from 'react-icons/fi';
import { salesInvoiceService } from '../services/salesInvoiceService';
import { salesQuotationService } from '../services/salesQuotationService';
import { creditNoteService } from '../services/creditNoteService';
import { deliveryChallanService } from '../services/deliveryChallanService';

const Account = () => {
  const navigate = useNavigate();
  const [counts, setCounts] = useState({
    invoices: 0,
    totalSales: 0,
    quotations: 0,
    creditNotes: 0,
    challans: 0,
  });

  useEffect(() => {
    const loadStats = async () => {
      try {
        const [invRes, qtRes, cnRes, dcRes] = await Promise.allSettled([
          salesInvoiceService.getAll({ page: 1, limit: 1 }),
          salesQuotationService.getAll({ page: 1, limit: 1 }),
          creditNoteService.getAll({ page: 1, limit: 1 }),
          deliveryChallanService.getAll({ page: 1, limit: 1 }),
        ]);

        setCounts({
          invoices: invRes.status === 'fulfilled' ? invRes.value?.data?.total || 0 : 0,
          totalSales:
            invRes.status === 'fulfilled'
              ? invRes.value?.data?.stats?.totalSales || 0
              : 0,
          quotations: qtRes.status === 'fulfilled' ? qtRes.value?.data?.total || 0 : 0,
          creditNotes:
            cnRes.status === 'fulfilled'
              ? cnRes.value?.data?.total || cnRes.value?.data?.creditNotes?.length || 0
              : 0,
          challans:
            dcRes.status === 'fulfilled'
              ? dcRes.value?.data?.total || dcRes.value?.data?.challans?.length || 0
              : 0,
        });
      } catch (err) {
        console.error('Account overview stats error:', err);
      }
    };
    loadStats();
  }, []);

  const accountModules = [
    {
      title: 'Invoice',
      description: 'Create, manage and view invoices, quotation references and payments',
      icon: FiFileText,
      path: '/invoice',
      iconBg: 'bg-blue-50',
      iconColor: 'text-blue-600',
    },
    {
      title: 'Quotation',
      description: 'Create quotations and convert approved quotations into invoices',
      icon: FiClipboard,
      path: '/sales-quotations',
      iconBg: 'bg-amber-50',
      iconColor: 'text-amber-600',
    },
    {
      title: 'Credit Note',
      description: 'Manage customer credit notes and adjustments',
      icon: FiCreditCard,
      path: '/credit-note',
      iconBg: 'bg-emerald-50',
      iconColor: 'text-emerald-600',
    },
    {
      title: 'Delivery Challan',
      description: 'Create and manage delivery challans',
      icon: FiTruck,
      path: '/delivery-challan',
      iconBg: 'bg-orange-50',
      iconColor: 'text-orange-600',
    },
    {
      title: 'Account Settings',
      description: 'Manage company details, prefixes, watermark & billing defaults',
      icon: FiSettings,
      path: '/sales-settings',
      iconBg: 'bg-purple-50',
      iconColor: 'text-purple-600',
    },
  ];

  const summaryTiles = [
    { label: 'Invoices', value: counts.invoices, icon: FiFileText, bg: 'bg-blue-50 text-blue-600', path: '/invoice' },
    { label: 'Quotations', value: counts.quotations, icon: FiClipboard, bg: 'bg-amber-50 text-amber-600', path: '/sales-quotations' },
    { label: 'Credit Notes', value: counts.creditNotes, icon: FiCreditCard, bg: 'bg-emerald-50 text-emerald-600', path: '/credit-note' },
    { label: 'Delivery Challans', value: counts.challans, icon: FiTruck, bg: 'bg-orange-50 text-orange-600', path: '/delivery-challan' },
    {
      label: 'Total Billed',
      value: `₹${Number(counts.totalSales || 0).toLocaleString('en-IN')}`,
      icon: FiBarChart2,
      bg: 'bg-purple-50 text-purple-600',
      path: '/invoice',
    },
  ];

  return (
    <div className="min-h-full bg-slate-50 p-4 sm:p-6 lg:p-8">
      <div className="mb-8">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-lg shadow-blue-600/20">
            <FiBarChart2 className="text-2xl" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Account
            </h1>
            <p className="mt-1 text-sm text-slate-500 sm:text-base">
              Manage your invoices, quotations, credit notes, delivery challans, and account settings.
            </p>
          </div>
        </div>
      </div>

      {/* SUMMARY */}
      <div className="mb-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {summaryTiles.map((tile) => {
          const Icon = tile.icon;
          return (
            <button
              key={tile.label}
              type="button"
              onClick={() => navigate(tile.path)}
              className="rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-blue-200 hover:shadow-md"
            >
              <div className="flex items-center gap-3">
                <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${tile.bg}`}>
                  <Icon />
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">{tile.label}</p>
                  <p className="text-base font-bold text-slate-900">{tile.value}</p>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* MODULE SECTION */}
      <div className="mb-5">
        <h2 className="text-lg font-semibold text-slate-900">Account Management</h2>
        <p className="mt-1 text-sm text-slate-500">Select a module to continue</p>
      </div>

      {/* MODULE CARDS */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {accountModules.map((module) => {
          const Icon = module.icon;
          return (
            <button
              key={module.path}
              type="button"
              onClick={() => navigate(module.path)}
              className="group w-full rounded-2xl border border-slate-200 bg-white p-6 text-left shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-blue-200 hover:shadow-xl hover:shadow-slate-200/60 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
            >
              <div className="flex items-start justify-between">
                <div
                  className={`flex h-14 w-14 items-center justify-center rounded-2xl ${module.iconBg} ${module.iconColor} transition-transform duration-200 group-hover:scale-110`}
                >
                  <Icon className="text-2xl" />
                </div>
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-50 text-slate-400 transition-all duration-200 group-hover:bg-blue-50 group-hover:text-blue-600">
                  <FiArrowRight className="transition-transform duration-200 group-hover:translate-x-0.5" />
                </div>
              </div>

              <div className="mt-6">
                <h3 className="text-xl font-semibold text-slate-900">{module.title}</h3>
                <p className="mt-2 max-w-md text-sm leading-6 text-slate-500">{module.description}</p>
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
                <span className="text-sm font-semibold text-blue-600">Open {module.title}</span>
                <FiArrowRight className="text-blue-600 transition-transform duration-200 group-hover:translate-x-1" />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default Account;
