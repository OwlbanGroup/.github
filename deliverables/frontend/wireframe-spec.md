# Frontend Wireframe Specification
## Blackbox AI Admin Dashboard

---

## Table of Contents
1. [Overview](#overview)
2. [Design System](#design-system)
3. [Page Specifications](#page-specifications)
4. [Component Library](#component-library)
5. [Interaction Flows](#interaction-flows)
6. [Sample Code Snippets](#sample-code-snippets)

---

## Overview

### Purpose
Developer-ready specification for building the Blackbox AI admin dashboard. This document provides detailed component breakdowns, interaction flows, and React/TypeScript code samples for immediate implementation.

### Technology Stack
- **Framework**: React 18+ with TypeScript
- **State Management**: React Query (TanStack Query) for server state
- **Styling**: Tailwind CSS with shadcn/ui components
- **Charts**: Recharts for data visualization
- **Tables**: TanStack Table with virtualization
- **Forms**: React Hook Form with Zod validation
- **Real-time**: WebSocket for live updates

### Design Principles
- **Data density**: Finance teams need comprehensive information at a glance
- **Speed**: Sub-200ms interactions, optimistic updates
- **Accessibility**: WCAG 2.1 AA compliant
- **Responsive**: Desktop-first (1280px+), tablet support (768px+)

---

## Design System

### Typography Scale
```css
/* Tailwind config */
{
  "fontSize": {
    "xs": ["0.75rem", { lineHeight: "1rem" }],
    "sm": ["0.875rem", { lineHeight: "1.25rem" }],
    "base": ["1rem", { lineHeight: "1.5rem" }],
    "lg": ["1.125rem", { lineHeight: "1.75rem" }],
    "xl": ["1.25rem", { lineHeight: "1.75rem" }],
    "2xl": ["1.5rem", { lineHeight: "2rem" }],
    "3xl": ["1.875rem", { lineHeight: "2.25rem" }]
  }
}
```

### Color Palette
```javascript
// colors.ts
export const colors = {
  // Semantic colors
  success: { 50: '#f0fdf4', 500: '#22c55e', 700: '#15803d' },
  warning: { 50: '#fffbeb', 500: '#f59e0b', 700: '#a16207' },
  error: { 50: '#fef2f2', 500: '#ef4444', 700: '#b91c1c' },
  info: { 50: '#eff6ff', 500: '#3b82f6', 700: '#1d4ed8' },

  // Transaction statuses
  status: {
    pending: '#f59e0b',
    settled: '#22c55e',
    failed: '#ef4444',
    refunded: '#6366f1',
    disputed: '#f97316'
  }
}
```

### Spacing System
```
2px, 4px, 8px, 12px, 16px, 24px, 32px, 48px, 64px
(Tailwind: 0.5, 1, 2, 3, 4, 6, 8, 12, 16)
```

### Component Variants
- **Buttons**: Primary, Secondary, Destructive, Ghost, Link
- **Inputs**: Default, Error, Disabled, with Icon
- **Cards**: Default, Elevated, Interactive
- **Badges**: Status indicators with dot, pill shape

---

## Page Specifications

### 1. Overview Dashboard

#### Layout Structure
```
┌─────────────────────────────────────────────────────┐
│  Header + Navigation                                │
├─────────────────────────────────────────────────────┤
│  KPI Cards Row (MRR, Net New, Cash, Customers)      │
├──────────────────┬──────────────────────────────────┤
│                  │                                  │
│  Usage Chart     │  Alerts Panel                    │
│  (60% width)     │  (40% width)                     │
│                  │                                  │
├──────────────────┴──────────────────────────────────┤
│  Top Customers Table                                │
└─────────────────────────────────────────────────────┘
```

#### Components Breakdown

**KPI Card Component**
- **Props**: `title`, `value`, `change`, `trend`, `loading`
- **Variants**: Currency, Percentage, Count
- **States**: Default, Loading (skeleton), Error
- **Size**: 300px × 140px (desktop)

**Usage Chart Component**
- **Chart Type**: Area chart with gradient fill
- **Data Points**: Daily token usage, request count
- **X-Axis**: Last 30 days
- **Y-Axis**: Dual axis (tokens left, requests right)
- **Interaction**: Tooltip on hover, click to drill down
- **Loading State**: Shimmer skeleton

**Alerts Panel**
- **Alert Types**: Fraud, Failed Payout, High Latency, Compliance
- **Priority**: Critical (red), Warning (yellow), Info (blue)
- **Actions**: Quick action buttons, "View Details" link
- **Max Items**: 5 visible, "View All" button

**Top Customers Table**
- **Columns**: Name, Plan, MRR, Status, Actions
- **Sorting**: Default by MRR descending
- **Actions**: View Details, Manage Subscription
- **Rows**: Top 10 customers

---

### 2. Transactions Page

#### Layout Structure
```
┌─────────────────────────────────────────────────────┐
│  Page Header + Export Button                        │
├─────────────────────────────────────────────────────┤
│  Filter Bar                                         │
│  [Date Range] [Status] [Processor] [Customer]       │
├─────────────────────────────────────────────────────┤
│  Transactions Table (Virtualized)                   │
│  ID | Date | Customer | Amount | Fees | Status | ⋮  │
│  ──────────────────────────────────────────────────│
│  ...100s of rows...                                 │
└─────────────────────────────────────────────────────┘
│  Transaction Detail Drawer (slide-in from right) ──>│
```

#### Components Breakdown

**Filter Bar Component**
- **Filters**:
  - Date Range (presets: Today, Last 7 days, Last 30 days, Custom)
  - Status (multi-select dropdown)
  - Processor (Stripe, PayPal, Plaid)
  - Customer (searchable autocomplete)
  - Amount Range (min/max inputs)
- **Actions**: Apply, Clear All, Save Filter
- **State**: Filters shown as pills below bar when active

**Transactions Table Component**
- **Virtualization**: TanStack Virtual for 10k+ rows
- **Row Height**: 52px
- **Columns**:
  - Transaction ID (mono font, truncated with tooltip)
  - Date (relative time + full timestamp on hover)
  - Customer (name + email on hover)
  - Amount (bold, with currency symbol)
  - Fees (muted color)
  - Status (badge component)
  - Actions (kebab menu)
- **Row Actions**: View Details, Refund, Download Receipt
- **Bulk Actions**: Select multiple → Bulk Refund, Export CSV

**Transaction Detail Drawer Component**
- **Width**: 600px
- **Sections**:
  - Header: Transaction ID, Status, Date
  - Payment Info: Amount, Fees, Net, Method
  - Customer Info: Name, Email, Click to view profile
  - Timeline: Visual timeline of status changes
  - Raw Metadata: Collapsible JSON viewer
  - Audit Log: Table of all actions
- **Actions**: Refund, Download Receipt, Copy Transaction ID

---

### 3. Reconciliation Page

#### Layout Structure
```
┌─────────────────────────────────────────────────────┐
│  Header + Stats (Matched: 95% | Unmatched: 42)      │
├──────────────────┬──────────────────────────────────┤
│                  │                                  │
│  Platform        │  Bank Feed                       │
│  Transactions    │  Transactions                    │
│  (Unmatched)     │  (Unmatched)                     │
│                  │                                  │
├──────────────────┴──────────────────────────────────┤
│  Auto-Match Suggestions Queue                       │
│  [High Confidence (90%+)] [Review (50-90%)] [Low]   │
└─────────────────────────────────────────────────────┘
```

#### Components Breakdown

**Reconciliation Stats Bar**
- **Metrics**:
  - Match Rate (percentage with trend)
  - Unmatched Count (clickable to filter)
  - Last Sync Time (with refresh button)
  - Total Variance (sum of unmatched amounts)

**Split Panel Component**
- **Left Panel**: Platform transactions (from transactions table)
- **Right Panel**: Bank transactions (from bank_transactions table)
- **Both**: Searchable, filterable, sortable
- **Interaction**: Drag from left → drop on right to create manual match
- **Visual**: Highlight compatible matches on hover

**Match Suggestion Card**
- **Layout**: Platform txn | Confidence bar | Bank txn
- **Confidence Indicator**: Color-coded progress bar
- **Match Reasons**: Chips showing match criteria (amount, date, description)
- **Actions**: Accept, Reject, View Details
- **Batch Actions**: Accept All High Confidence

**Manual Match Modal**
- **Trigger**: Click "Manual Match" or drag-drop
- **Fields**:
  - Transaction selector (autocomplete)
  - Bank transaction selector (autocomplete)
  - Amount (pre-filled, editable for partial match)
  - Notes (text area)
- **Validation**: Amount <= transaction amount
- **Submit**: Create match, update both lists

---

### 4. Refunds & Disputes Page

#### Layout Structure
```
┌─────────────────────────────────────────────────────┐
│  Tabs: [Refunds] [Disputes]                         │
├─────────────────────────────────────────────────────┤
│  Filter Bar + Status Pills                          │
├─────────────────────────────────────────────────────┤
│  Queue Table                                        │
│  ID | Transaction | Customer | Amount | Status | ⋮  │
└─────────────────────────────────────────────────────┘
```

#### Components Breakdown

**Dispute Queue Table**
- **Columns**: Dispute ID, Transaction ID, Customer, Amount, Reason, Status, Evidence Due, Actions
- **Sorting**: Default by Evidence Due (ascending)
- **Filters**: Status, Reason, Date Range
- **Row Colors**: Red highlight if evidence due < 48 hours
- **Actions**: Submit Evidence, View Details, Escalate

**Dispute Detail Modal**
- **Sections**:
  - Dispute Info: ID, Status, Reason, Amount
  - Transaction Details: Link to transaction
  - Evidence Form: File upload, text input, checkboxes
  - Timeline: Dispute events
- **Actions**: Submit Evidence, Request Extension, Accept Dispute

**Refund Queue Table**
- **Columns**: Refund ID, Transaction ID, Customer, Amount, Reason, Status, Date
- **Bulk Actions**: Approve Multiple, Export Report

---

### 5. Settings Page

#### Layout Structure
```
┌─────────────────────────────────────────────────────┐
│  Sidebar Navigation                                 │
│  - Payment Processors                               │
│  - Dunning Rules                                    │
│  - Roles & Permissions                              │
│  - Webhooks                                         │
│  - API Keys                                         │
├─────────────────────────────────────────────────────┤
│  Content Area (based on selection)                  │
└─────────────────────────────────────────────────────┘
```

#### Components Breakdown

**Payment Processor Card**
- **Layout**: Logo | Status | Last Sync | Actions
- **Processors**: Stripe, PayPal, Plaid
- **Status**: Connected (green), Disconnected (gray), Error (red)
- **Actions**: Configure, Disconnect, Test Connection, View Logs

**Dunning Rules Builder**
- **Interface**: Visual timeline builder
- **Rule Components**: Delay (days), Action (email/pause), Email Template
- **Templates**: Drag-and-drop email template editor
- **Preview**: Live preview of email with sample data

**Roles & Permissions Matrix**
- **Layout**: Table with roles as columns, permissions as rows
- **Interaction**: Checkboxes to toggle permissions
- **Roles**: Admin, Finance Manager, Finance Analyst, Support
- **Permissions**: Grouped by resource (Transactions, Refunds, Customers, etc.)

---

## Component Library

### Core Components

#### 1. Button Component
```typescript
// Button.tsx
import { cva, type VariantProps } from 'class-variance-authority';
import { ButtonHTMLAttributes, forwardRef } from 'react';

const buttonVariants = cva(
  'inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        primary: 'bg-blue-600 text-white hover:bg-blue-700 focus-visible:ring-blue-600',
        secondary: 'bg-gray-100 text-gray-900 hover:bg-gray-200 focus-visible:ring-gray-400',
        destructive: 'bg-red-600 text-white hover:bg-red-700 focus-visible:ring-red-600',
        ghost: 'hover:bg-gray-100 hover:text-gray-900',
        link: 'text-blue-600 underline-offset-4 hover:underline'
      },
      size: {
        sm: 'h-8 px-3',
        md: 'h-10 px-4',
        lg: 'h-12 px-6'
      }
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md'
    }
  }
);

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, loading, children, ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={buttonVariants({ variant, size, className })}
        disabled={loading || props.disabled}
        {...props}
      >
        {loading && <LoadingSpinner className="mr-2 h-4 w-4" />}
        {children}
      </button>
    );
  }
);
```

#### 2. KPI Card Component
```typescript
// KPICard.tsx
import { TrendingUp, TrendingDown } from 'lucide-react';

interface KPICardProps {
  title: string;
  value: string | number;
  change?: number;
  trend?: 'up' | 'down';
  format?: 'currency' | 'percentage' | 'number';
  loading?: boolean;
}

export function KPICard({ title, value, change, trend, format = 'number', loading }: KPICardProps) {
  if (loading) {
    return (
      <div className="bg-white p-6 rounded-lg border border-gray-200 animate-pulse">
        <div className="h-4 bg-gray-200 rounded w-1/2 mb-4" />
        <div className="h-8 bg-gray-200 rounded w-3/4" />
      </div>
    );
  }

  const formattedValue = formatValue(value, format);
  const changeColor = trend === 'up' ? 'text-green-600' : 'text-red-600';
  const TrendIcon = trend === 'up' ? TrendingUp : TrendingDown;

  return (
    <div className="bg-white p-6 rounded-lg border border-gray-200 hover:shadow-md transition-shadow">
      <div className="text-sm font-medium text-gray-600 mb-2">{title}</div>
      <div className="flex items-baseline justify-between">
        <div className="text-3xl font-semibold text-gray-900">{formattedValue}</div>
        {change !== undefined && (
          <div className={`flex items-center text-sm font-medium ${changeColor}`}>
            <TrendIcon className="h-4 w-4 mr-1" />
            {Math.abs(change)}%
          </div>
        )}
      </div>
    </div>
  );
}

function formatValue(value: string | number, format: string): string {
  if (typeof value === 'string') return value;

  switch (format) {
    case 'currency':
      return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value);
    case 'percentage':
      return `${(value * 100).toFixed(2)}%`;
    case 'number':
    default:
      return new Intl.NumberFormat('en-US').format(value);
  }
}
```

#### 3. Status Badge Component
```typescript
// StatusBadge.tsx
import { cva } from 'class-variance-authority';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium',
  {
    variants: {
      status: {
        pending: 'bg-yellow-50 text-yellow-700 border border-yellow-200',
        settled: 'bg-green-50 text-green-700 border border-green-200',
        failed: 'bg-red-50 text-red-700 border border-red-200',
        refunded: 'bg-purple-50 text-purple-700 border border-purple-200',
        disputed: 'bg-orange-50 text-orange-700 border border-orange-200'
      }
    }
  }
);

interface StatusBadgeProps {
  status: 'pending' | 'settled' | 'failed' | 'refunded' | 'disputed';
  withDot?: boolean;
}

export function StatusBadge({ status, withDot = true }: StatusBadgeProps) {
  return (
    <span className={badgeVariants({ status })}>
      {withDot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </span>
  );
}
```

#### 4. Transactions Table Component
```typescript
// TransactionsTable.tsx
import { useVirtualizer } from '@tanstack/react-virtual';
import { useRef } from 'react';
import { Transaction } from '@/types';

interface TransactionsTableProps {
  transactions: Transaction[];
  onRowClick: (transaction: Transaction) => void;
}

export function TransactionsTable({ transactions, onRowClick }: TransactionsTableProps) {
  const parentRef = useRef<HTMLDivElement>(null);

  const rowVirtualizer = useVirtualizer({
    count: transactions.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 52,
    overscan: 10
  });

  return (
    <div ref={parentRef} className="h-[600px] overflow-auto border border-gray-200 rounded-lg">
      <table className="w-full">
        <thead className="sticky top-0 bg-gray-50 border-b border-gray-200 z-10">
          <tr>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-600 uppercase">ID</th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-600 uppercase">Date</th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-600 uppercase">Customer</th>
            <th className="px-4 py-3 text-right text-xs font-medium text-gray-600 uppercase">Amount</th>
            <th className="px-4 py-3 text-right text-xs font-medium text-gray-600 uppercase">Fees</th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-600 uppercase">Status</th>
            <th className="px-4 py-3 text-right text-xs font-medium text-gray-600 uppercase">Actions</th>
          </tr>
        </thead>
        <tbody style={{ height: `${rowVirtualizer.getTotalSize()}px` }}>
          {rowVirtualizer.getVirtualItems().map((virtualRow) => {
            const transaction = transactions[virtualRow.index];
            return (
              <tr
                key={transaction.id}
                className="border-b border-gray-100 hover:bg-gray-50 cursor-pointer"
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  height: `${virtualRow.size}px`,
                  transform: `translateY(${virtualRow.start}px)`
                }}
                onClick={() => onRowClick(transaction)}
              >
                <td className="px-4 py-3 text-sm font-mono text-gray-600">
                  {transaction.id.slice(0, 8)}...
                </td>
                <td className="px-4 py-3 text-sm text-gray-900">
                  {formatDate(transaction.created_at)}
                </td>
                <td className="px-4 py-3 text-sm text-gray-900">{transaction.customer_name}</td>
                <td className="px-4 py-3 text-sm font-semibold text-gray-900 text-right">
                  {formatCurrency(transaction.amount, transaction.currency)}
                </td>
                <td className="px-4 py-3 text-sm text-gray-600 text-right">
                  {formatCurrency(transaction.fees, transaction.currency)}
                </td>
                <td className="px-4 py-3">
                  <StatusBadge status={transaction.status} />
                </td>
                <td className="px-4 py-3 text-right">
                  <ActionMenu transaction={transaction} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
```

---

## Interaction Flows

### Flow 1: Process a Refund

**User Journey:**
1. Navigate to Transactions page
2. Filter for settled transactions
3. Click on transaction row → Detail drawer opens
4. Click "Refund" button → Refund modal appears
5. Select refund amount (full or partial)
6. Select reason from dropdown
7. Add optional notes
8. Click "Submit Refund"
9. Optimistic UI update: Status changes to "Refunding..."
10. API call completes → Status updates to "Refunded"
11. Toast notification: "Refund initiated successfully"
12. Audit log entry created automatically

**Component Flow:**
```
TransactionsTable → TransactionDetailDrawer → RefundModal → API → Toast
```

**State Management:**
```typescript
// useRefund.ts
import { useMutation, useQueryClient } from '@tanstack/react-query';

export function useRefund() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: RefundRequest) => {
      const response = await fetch(`/api/transactions/${data.transactionId}/refund`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      return response.json();
    },
    onMutate: async (variables) => {
      // Optimistic update
      await queryClient.cancelQueries(['transactions']);
      const previous = queryClient.getQueryData(['transactions']);

      queryClient.setQueryData(['transactions'], (old: Transaction[]) =>
        old.map(t => t.id === variables.transactionId
          ? { ...t, status: 'refunding' }
          : t
        )
      );

      return { previous };
    },
    onError: (err, variables, context) => {
      // Rollback on error
      queryClient.setQueryData(['transactions'], context.previous);
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['transactions']);
    }
  });
}
```

---

### Flow 2: Auto-Reconciliation Review

**User Journey:**
1. Navigate to Reconciliation page
2. View "Auto-Match Suggestions" queue
3. Filter by confidence: High (>90%)
4. Review match card showing:
   - Platform transaction details
   - Bank transaction details
   - Confidence score and match reasons
5. Options:
   - **Accept**: Click checkmark → Match created, both items removed from queue
   - **Reject**: Click X → Suggestion dismissed, items stay in unmatched lists
   - **View Details**: Click card → Expanded view with full metadata
6. Batch action: "Accept All High Confidence" → Bulk create matches
7. Success: Toast shows "42 matches created"

**Visual Design:**
```
┌────────────────────────────────────────────────────┐
│  Match Suggestion Card                             │
├────────────────────────────────────────────────────┤
│  Platform Transaction          Bank Transaction    │
│  ┌──────────────────┐          ┌──────────────────┐│
│  │ TXN_ABC123       │          │ Wells Fargo      ││
│  │ $99.00           │   ═══>   │ $99.00           ││
│  │ Jan 15, 2026     │  [95%]   │ Jan 16, 2026     ││
│  │ Customer: Acme   │          │ Desc: STRIPE*... ││
│  └──────────────────┘          └──────────────────┘│
│                                                     │
│  Match Reasons: [Amount] [Date±1] [Stripe ID]      │
│                                                     │
│  [✓ Accept]  [✗ Reject]  [🔍 Details]              │
└────────────────────────────────────────────────────┘
```

---

### Flow 3: WebSocket Live Updates

**Real-time KPI Updates:**
```typescript
// useRealtimeKPIs.ts
import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';

export function useRealtimeKPIs() {
  const queryClient = useQueryClient();

  useEffect(() => {
    const ws = new WebSocket('wss://admin.api.blackbox.ai/realtime');

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);

      switch (data.type) {
        case 'kpi_update':
          queryClient.setQueryData(['overview'], (old: Overview) => ({
            ...old,
            ...data.payload
          }));
          break;

        case 'new_transaction':
          queryClient.invalidateQueries(['transactions']);
          // Show toast notification
          toast.info(`New transaction: ${formatCurrency(data.payload.amount)}`);
          break;

        case 'dispute_alert':
          // Show high-priority alert
          toast.error(`New dispute filed: ${data.payload.transaction_id}`);
          queryClient.invalidateQueries(['disputes']);
          break;
      }
    };

    return () => ws.close();
  }, [queryClient]);
}
```

---

## Sample Code Snippets

### Complete Page Example: Overview Dashboard

```typescript
// pages/OverviewPage.tsx
import { useQuery } from '@tanstack/react-query';
import { KPICard } from '@/components/KPICard';
import { UsageChart } from '@/components/UsageChart';
import { AlertsPanel } from '@/components/AlertsPanel';
import { TopCustomersTable } from '@/components/TopCustomersTable';
import { useRealtimeKPIs } from '@/hooks/useRealtimeKPIs';

export function OverviewPage() {
  const { data: overview, isLoading } = useQuery({
    queryKey: ['overview'],
    queryFn: async () => {
      const res = await fetch('/api/admin/overview');
      return res.json();
    }
  });

  useRealtimeKPIs(); // Enable live updates

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <header className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-600 mt-1">Real-time financial metrics</p>
      </header>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <KPICard
          title="Monthly Recurring Revenue"
          value={overview?.mrr}
          change={12.5}
          trend="up"
          format="currency"
          loading={isLoading}
        />
        <KPICard
          title="Net New MRR"
          value={overview?.net_new_mrr}
          change={8.3}
          trend="up"
          format="currency"
          loading={isLoading}
        />
        <KPICard
          title="Cash Balance"
          value={overview?.cash_balance}
          format="currency"
          loading={isLoading}
        />
        <KPICard
          title="Active Customers"
          value={overview?.active_customers}
          change={5.2}
          trend="up"
          format="number"
          loading={isLoading}
        />
      </div>

      {/* Charts and Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        <div className="lg:col-span-2">
          <UsageChart />
        </div>
        <div>
          <AlertsPanel />
        </div>
      </div>

      {/* Top Customers */}
      <div>
        <TopCustomersTable customers={overview?.top_customers || []} />
      </div>
    </div>
  );
}
```

### Filter Bar Component

```typescript
// components/FilterBar.tsx
import { useState } from 'react';
import { DateRangePicker } from './DateRangePicker';
import { MultiSelect } from './MultiSelect';
import { CustomerSearch } from './CustomerSearch';

interface FilterBarProps {
  onFilterChange: (filters: Filters) => void;
}

export function FilterBar({ onFilterChange }: FilterBarProps) {
  const [filters, setFilters] = useState<Filters>({
    dateRange: { from: null, to: null },
    status: [],
    processor: [],
    customerId: null
  });

  const handleApply = () => {
    onFilterChange(filters);
  };

  const handleClear = () => {
    const emptyFilters = {
      dateRange: { from: null, to: null },
      status: [],
      processor: [],
      customerId: null
    };
    setFilters(emptyFilters);
    onFilterChange(emptyFilters);
  };

  return (
    <div className="bg-white p-4 rounded-lg border border-gray-200 space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <DateRangePicker
          value={filters.dateRange}
          onChange={(range) => setFilters({ ...filters, dateRange: range })}
        />

        <MultiSelect
          label="Status"
          options={[
            { value: 'pending', label: 'Pending' },
            { value: 'settled', label: 'Settled' },
            { value: 'failed', label: 'Failed' },
            { value: 'refunded', label: 'Refunded' }
          ]}
          value={filters.status}
          onChange={(status) => setFilters({ ...filters, status })}
        />

        <MultiSelect
          label="Processor"
          options={[
            { value: 'stripe', label: 'Stripe' },
            { value: 'paypal', label: 'PayPal' },
            { value: 'plaid', label: 'Plaid' }
          ]}
          value={filters.processor}
          onChange={(processor) => setFilters({ ...filters, processor })}
        />

        <CustomerSearch
          value={filters.customerId}
          onChange={(customerId) => setFilters({ ...filters, customerId })}
        />
      </div>

      <div className="flex justify-between items-center">
        <div className="flex gap-2">
          {/* Active filter pills */}
          {filters.status.map(s => (
            <FilterPill key={s} label={s} onRemove={() => {
              setFilters({ ...filters, status: filters.status.filter(x => x !== s) });
            }} />
          ))}
        </div>

        <div className="flex gap-2">
          <Button variant="secondary" onClick={handleClear}>Clear All</Button>
          <Button variant="primary" onClick={handleApply}>Apply Filters</Button>
        </div>
      </div>
    </div>
  );
}
```

---

## Accessibility Checklist

- [ ] Keyboard navigation: All interactive elements accessible via Tab
- [ ] Screen reader: ARIA labels on all icons and interactive elements
- [ ] Focus indicators: Visible focus ring on all focusable elements
- [ ] Color contrast: WCAG AA compliance (4.5:1 for normal text)
- [ ] Error states: Clear error messages with `aria-invalid` and `aria-describedby`
- [ ] Loading states: `aria-busy` and skeleton screens
- [ ] Modals: Focus trap, Esc to close, focus restoration
- [ ] Tables: `scope` attributes on headers, sortable columns announced
- [ ] Forms: Labels associated with inputs, validation feedback

---

## Performance Targets

- **Initial Load**: < 2s (FCP)
- **Time to Interactive**: < 3s
- **Table Rendering**: 10k rows with virtualization, 60fps scroll
- **Chart Updates**: < 100ms for data refresh
- **API Response**: P95 < 500ms
- **WebSocket Latency**: < 200ms for KPI updates

---

## Browser Support

- Chrome 100+
- Firefox 100+
- Safari 15+
- Edge 100+

---

## Deployment Notes

1. **Build**: `npm run build` (Vite or Next.js)
2. **Environment Variables**:
   - `VITE_API_URL`: Backend API base URL
   - `VITE_WS_URL`: WebSocket server URL
3. **CDN**: Deploy static assets to CDN
4. **CSP**: Configure Content Security Policy headers
5. **Monitoring**: Integrate Sentry for error tracking, PostHog for analytics

---

## Next Steps for Development Team

1. **Week 1-2**: Set up design system, component library, and storybook
2. **Week 3-4**: Build Overview and Transactions pages
3. **Week 5-6**: Build Reconciliation and Refunds pages
4. **Week 7-8**: Build Settings page and integrate all APIs
5. **Week 9-10**: Testing, accessibility audit, performance optimization

---

## Figma Export Instructions

For a clickable Figma prototype:
1. Import design tokens (colors, spacing, typography) as Figma variables
2. Create component library matching code components above
3. Build page frames using 1280px desktop layout
4. Add interactive overlays for modals and drawers
5. Link buttons to corresponding pages for clickable prototype
6. Export developer handoff with CSS, spacing, and asset downloads

**Figma Template Structure:**
```
Pages/
├── 🎨 Design System
│   ├── Colors
│   ├── Typography
│   ├── Components
│   └── Icons
├── 📊 Overview Dashboard
├── 💰 Transactions
├── 🔄 Reconciliation
├── 💸 Refunds & Disputes
└── ⚙️ Settings
```
