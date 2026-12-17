import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Code,
  Highlighter,
  Indent,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  Outdent,
  Palette,
  Redo,
  RemoveFormatting,
  Search,
  Send,
  Strikethrough,
  Subscript,
  Superscript,
  Table as TableIcon,
  Underline,
  Undo,
  X,
  type LucideIcon
} from 'lucide-react';
import { toast } from 'sonner';
import AdminLayout from '../../components/admin/AdminLayout';
import Card from '../../components/admin/Card';
import Button from '../../components/admin/Button';
import ConfirmDialog from '../../components/admin/ConfirmDialog';
import Field from '../../components/admin/Field';
import IconButton from '../../components/admin/IconButton';
import Modal from '../../components/admin/Modal';
import SearchInput from '../../components/admin/SearchInput';
import Select from '../../components/admin/Select';
import UserAvatar from '../../components/common/UserAvatar';
import { useAuth } from '../../context/AuthContext';
import { API_BASE_URL } from '../../config';

interface UserOption {
  _id: string;
  name: string;
  email: string;
  role: string;
  orders?: number;
  createdAt?: string;
}

interface SentRecord {
  id: string;
  recipient: string;
  subject: string;
  sentAt: string;
}

const COLOR_SWATCHES = [
  { name: 'Dark Charcoal', color: '#111827' },
  { name: 'Slate Gray', color: '#4b5563' },
  { name: 'Muted Gray', color: '#9ca3af' },
  { name: 'Brand Indigo', color: '#4f46e5' },
  { name: 'Royal Blue', color: '#2563eb' },
  { name: 'Emerald Green', color: '#059669' },
  { name: 'Amber Gold', color: '#d97706' },
  { name: 'Crimson Red', color: '#dc2626' },
  { name: 'Rose Pink', color: '#e11d48' },
  { name: 'Purple', color: '#9333ea' }
];

const HIGHLIGHT_SWATCHES = [
  { name: 'Yellow', color: '#fef08a' },
  { name: 'Green', color: '#bbf7d0' },
  { name: 'Blue', color: '#bfdbfe' },
  { name: 'Pink', color: '#fbcfe8' },
  { name: 'Orange', color: '#fed7aa' },
  { name: 'Lavender', color: '#e9d5ff' },
  { name: 'Remove Highlight', color: 'transparent' }
];

const EMAIL_TEMPLATES = [
  {
    title: 'Special Offer / Discount',
    subject: 'Exclusive 20% Off Your Next CosmeGlow Skincare Order ✨',
    message: `<p>We appreciate you being a part of the <strong>CosmeGlow</strong> family!</p><p>As a token of our gratitude, we would love to offer you an exclusive <span style="color: #4f46e5; font-weight: bold;">20% discount</span> on your next order across our entire biological cellular restoration collection.</p><p>Use code <strong>GLOW20</strong> at checkout to claim your savings. If you need any recommendations for your daily skincare regimen, our specialists are always here to assist you.</p><p>Warm regards,<br/><strong>The CosmeGlow Team</strong></p>`
  },
  {
    title: 'Order Status Update',
    subject: 'Important Update Regarding Your CosmeGlow Order',
    message: `<p>We are writing to share an update regarding your recent order.</p><p>Our botanical laboratory and fulfillment center has carefully packed and inspected your items to ensure optimal formula stability and freshness. Your package is dispatched and on its way to you.</p><p>You can track the live shipment progress directly from your account dashboard or using the tracking link previously shared.</p><p>Thank you for choosing <strong>CosmeGlow</strong>!</p>`
  },
  {
    title: 'Customer Feedback & Care',
    subject: 'How is your CosmeGlow routine going?',
    message: `<p>We hope your new skincare routine is treating your skin with the care and glow it deserves!</p><p>We always strive to deliver the highest quality biological formulations. If you have any feedback, questions about product application, or need personalized recommendations, please reply to this email.</p><p>Your satisfaction is our utmost priority.</p>`
  }
];

const TEXT_STYLES = [
  { value: 'p', label: 'Normal' },
  { value: 'h1', label: 'Heading 1' },
  { value: 'h2', label: 'Heading 2' },
  { value: 'h3', label: 'Heading 3' }
];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface ToolbarButtonProps {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
  active?: boolean;
}

/** Button of the text editor; does not take the focus away from the text. */
const ToolbarButton: React.FC<ToolbarButtonProps> = ({ icon, label, onClick, active = false }) => (
  <IconButton
    icon={icon}
    label={label}
    aria-pressed={active}
    onMouseDown={(e) => e.preventDefault()}
    onClick={onClick}
    className={active ? 'bg-slate-200 text-slate-900' : ''}
  />
);

const ToolbarDivider = () => <span aria-hidden className="w-px h-5 bg-slate-200 mx-1" />;

export const SendEmail: React.FC = () => {
  const [searchParams] = useSearchParams();
  const { accessToken } = useAuth();

  // Mode: 'individual' (select specific users) | 'all' (broadcast to all)
  const [targetType, setTargetType] = useState<'individual' | 'all'>('individual');

  // Selected Users List (supports single OR multiple users!)
  const [selectedUsers, setSelectedUsers] = useState<UserOption[]>([]);

  // CC and BCC State
  const [showCc, setShowCc] = useState(false);
  const [cc, setCc] = useState('');
  const [showBcc, setShowBcc] = useState(false);
  const [bcc, setBcc] = useState('');

  // Form State
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [isHtmlMode, setIsHtmlMode] = useState(false);
  const [sending, setSending] = useState(false);

  // Search & Dropdown State
  const [userSearchTerm, setUserSearchTerm] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [usersList, setUsersList] = useState<UserOption[]>([]);
  const [withoutEmail, setWithoutEmail] = useState(0);
  const [loadingUsers, setLoadingUsers] = useState(false);

  // Popover State for Color and Highlighter
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [showHighlightPicker, setShowHighlightPicker] = useState(false);
  const [customTextColor, setCustomTextColor] = useState('#4f46e5');

  // Users Directory Modal State (with checkboxes for multi-select!)
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [modalSearchTerm, setModalSearchTerm] = useState('');
  const [tempSelectedIds, setTempSelectedIds] = useState<string[]>([]);

  const [linkUrl, setLinkUrl] = useState('');
  const [linkOpen, setLinkOpen] = useState(false);
  const [confirmAllOpen, setConfirmAllOpen] = useState(false);

  // Refs
  const dropdownRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<HTMLDivElement>(null);
  const colorPickerRef = useRef<HTMLDivElement>(null);
  const highlightPickerRef = useRef<HTMLDivElement>(null);
  const savedSelectionRange = useRef<Range | null>(null);

  // History state
  const [sentHistory, setSentHistory] = useState<SentRecord[]>([]);

  // Synchronize editor innerHTML when message changes externally (e.g. presets, reset)
  useEffect(() => {
    if (!isHtmlMode && editorRef.current) {
      if (editorRef.current.innerHTML !== message) {
        editorRef.current.innerHTML = message;
      }
    }
  }, [message, isHtmlMode]);

  // Handle click outside dropdown and popovers to close them safely
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (dropdownRef.current && !dropdownRef.current.contains(target)) {
        setIsDropdownOpen(false);
      }
      if (colorPickerRef.current && !colorPickerRef.current.contains(target)) {
        setShowColorPicker(false);
      }
      if (highlightPickerRef.current && !highlightPickerRef.current.contains(target)) {
        setShowHighlightPicker(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Fetch users for selector
  useEffect(() => {
    if (!accessToken) return;
    const fetchUsers = async () => {
      setLoadingUsers(true);
      try {
        const response = await fetch(`${API_BASE_URL}/admin/users?limit=1000`, {
          headers: { Authorization: `Bearer ${accessToken}` }
        });
        if (response.ok) {
          const data = await response.json();
          const everyone: (Omit<UserOption, 'email'> & { email?: string | null })[] = data.users || [];
          // Customers who signed up with their phone number may have no email address
          const fetchedUsers = everyone.filter((u): u is UserOption => Boolean(u.email?.trim()));
          setUsersList(fetchedUsers);
          setWithoutEmail(everyone.length - fetchedUsers.length);

          // If URL params exist (?email=...), pre-select the user
          const urlEmail = searchParams.get('email');
          const urlName = searchParams.get('name');
          if (urlEmail) {
            const matched = fetchedUsers.find(
              (u) => u.email.toLowerCase() === urlEmail.toLowerCase()
            );
            if (matched) {
              setSelectedUsers([matched]);
            } else {
              setSelectedUsers([
                {
                  _id: 'url-' + Date.now(),
                  name: urlName || urlEmail.split('@')[0],
                  email: urlEmail,
                  role: 'custom'
                }
              ]);
            }
            setTargetType('individual');
          }
        }
      } catch (err) {
        console.error('Error fetching users for email selector:', err);
      } finally {
        setLoadingUsers(false);
      }
    };

    fetchUsers();
  }, [accessToken, searchParams]);

  // Save current selection range inside editor
  const saveSelection = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && editorRef.current) {
      const range = sel.getRangeAt(0);
      if (editorRef.current.contains(range.commonAncestorContainer)) {
        savedSelectionRange.current = range.cloneRange();
      }
    }
  };

  // Restore saved selection range
  const restoreSelection = () => {
    if (savedSelectionRange.current) {
      const sel = window.getSelection();
      if (sel) {
        sel.removeAllRanges();
        sel.addRange(savedSelectionRange.current);
      }
    }
  };

  // Execute formatting command on rich text editor
  const executeCommand = (command: string, value: string | undefined = undefined) => {
    if (isHtmlMode) {
      toast.info('Switch to visual editor mode to use formatting tools.');
      return;
    }
    if (editorRef.current) {
      editorRef.current.focus();
      restoreSelection();
      try {
        document.execCommand('styleWithCSS', false, 'true');
      } catch {
        // ignore
      }
      document.execCommand(command, false, value);
      saveSelection();
      setMessage(editorRef.current.innerHTML);
    }
  };

  // Format block (Paragraph, H1, H2, H3)
  const handleFormatBlock = (tag: string) => {
    if (isHtmlMode) {
      toast.info('Switch to visual editor mode to use formatting tools.');
      return;
    }
    if (editorRef.current) {
      editorRef.current.focus();
      restoreSelection();
      try {
        document.execCommand('formatBlock', false, `<${tag}>`);
      } catch {
        try {
          document.execCommand('formatBlock', false, tag);
        } catch (e) {
          console.warn('formatBlock error', e);
        }
      }
      saveSelection();
      setMessage(editorRef.current.innerHTML);
    }
  };

  // Apply text color
  const applyColor = (color: string) => {
    if (isHtmlMode) return;
    if (editorRef.current) {
      editorRef.current.focus();
      restoreSelection();
      try {
        document.execCommand('styleWithCSS', false, 'true');
      } catch {
        // ignore
      }
      document.execCommand('foreColor', false, color);
      saveSelection();
      setMessage(editorRef.current.innerHTML);
    }
    setShowColorPicker(false);
  };

  // Apply background highlight
  const applyHighlight = (color: string) => {
    if (isHtmlMode) return;
    if (editorRef.current) {
      editorRef.current.focus();
      restoreSelection();
      try {
        document.execCommand('styleWithCSS', false, 'true');
      } catch {
        // ignore
      }
      if (color === 'transparent') {
        document.execCommand('removeFormat', false);
      } else {
        try {
          document.execCommand('hiliteColor', false, color);
        } catch {
          document.execCommand('backColor', false, color);
        }
      }
      saveSelection();
      setMessage(editorRef.current.innerHTML);
    }
    setShowHighlightPicker(false);
  };

  const openLinkWindow = () => {
    saveSelection();
    setLinkUrl('');
    setLinkOpen(true);
  };

  const insertLink = (event: React.FormEvent) => {
    event.preventDefault();
    const typed = linkUrl.trim();
    const url = /^(https?:|mailto:|tel:)/i.test(typed) ? typed : `https://${typed}`;
    if (!typed || !URL.canParse(url)) {
      toast.error('This link is not valid.');
      return;
    }
    setLinkOpen(false);
    // The window gives the focus back first, then the text selection can be restored
    setTimeout(() => executeCommand('createLink', url));
  };

  const handleInsertTable = () => {
    if (isHtmlMode) {
      toast.info('Switch to visual editor mode to use formatting tools.');
      return;
    }
    const tableHtml = `
      <table style="width:100%; border-collapse:collapse; margin:14px 0; border:1px solid #cbd5e1; font-size:12px;">
        <thead>
          <tr style="background:#f1f5f9;">
            <th style="border:1px solid #cbd5e1; padding:8px 12px; text-align:left; font-weight:bold;">Item / Service</th>
            <th style="border:1px solid #cbd5e1; padding:8px 12px; text-align:left; font-weight:bold;">Details</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="border:1px solid #cbd5e1; padding:8px 12px;">Cell 1</td>
            <td style="border:1px solid #cbd5e1; padding:8px 12px;">Description 1</td>
          </tr>
          <tr>
            <td style="border:1px solid #cbd5e1; padding:8px 12px;">Cell 2</td>
            <td style="border:1px solid #cbd5e1; padding:8px 12px;">Description 2</td>
          </tr>
        </tbody>
      </table><p><br/></p>
    `;
    if (editorRef.current) {
      editorRef.current.focus();
      restoreSelection();
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0 && editorRef.current.contains(sel.anchorNode)) {
        document.execCommand('insertHTML', false, tableHtml);
      } else {
        editorRef.current.innerHTML += tableHtml;
      }
      saveSelection();
      setMessage(editorRef.current.innerHTML);
    }
  };

  const toggleHtmlMode = () => {
    if (!isHtmlMode && editorRef.current) {
      setMessage(editorRef.current.innerHTML);
    }
    setIsHtmlMode((prev) => !prev);
    setShowColorPicker(false);
    setShowHighlightPicker(false);
  };

  // Add a user from autocomplete dropdown
  const handleSelectFromDropdown = (user: UserOption) => {
    if (!selectedUsers.some((u) => u._id === user._id || u.email.toLowerCase() === user.email.toLowerCase())) {
      setSelectedUsers((prev) => [...prev, user]);
    } else {
      toast.info('User is already selected.');
    }
    setIsDropdownOpen(false);
    setUserSearchTerm('');
  };

  // Add an address that does not belong to a customer
  const handleAddCustomEmail = (customEmail: string) => {
    const clean = customEmail.trim();
    if (!EMAIL_PATTERN.test(clean)) {
      toast.error('This email address is not valid.');
      return;
    }

    if (selectedUsers.some((u) => u.email.toLowerCase() === clean.toLowerCase())) {
      toast.info('This email is already in the recipient list.');
      return;
    }

    const customUser: UserOption = {
      _id: 'custom-' + Date.now(),
      name: clean.split('@')[0],
      email: clean,
      role: 'custom'
    };

    setSelectedUsers((prev) => [...prev, customUser]);
    setIsDropdownOpen(false);
    setUserSearchTerm('');
  };

  // Remove single recipient
  const handleRemoveUser = (userId: string) => {
    setSelectedUsers((prev) => prev.filter((u) => u._id !== userId));
  };

  // Clear all recipients
  const handleClearAllRecipients = () => {
    setSelectedUsers([]);
  };

  // Modal handlers (Multi-select with checkboxes)
  const openSelectModal = () => {
    setTempSelectedIds(selectedUsers.map((u) => u._id).filter((id) => usersList.some((u) => u._id === id)));
    setModalSearchTerm('');
    setUserModalOpen(true);
  };

  const toggleUserCheckbox = (userId: string) => {
    setTempSelectedIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const modalFilteredUsers = usersList.filter(
    (u) =>
      u.email.toLowerCase().includes(modalSearchTerm.toLowerCase()) ||
      u.name?.toLowerCase().includes(modalSearchTerm.toLowerCase())
  );

  const isAllModalSelected =
    modalFilteredUsers.length > 0 &&
    modalFilteredUsers.every((u) => tempSelectedIds.includes(u._id));

  const handleToggleSelectAll = () => {
    const filteredIds = modalFilteredUsers.map((u) => u._id);
    if (isAllModalSelected) {
      setTempSelectedIds((prev) => prev.filter((id) => !filteredIds.includes(id)));
    } else {
      setTempSelectedIds((prev) => Array.from(new Set([...prev, ...filteredIds])));
    }
  };

  const confirmModalSelection = () => {
    const chosenUsers = usersList.filter((u) => tempSelectedIds.includes(u._id));
    const customUsers = selectedUsers.filter((u) => u._id.startsWith('custom-') || u._id.startsWith('url-'));
    setSelectedUsers([...chosenUsers, ...customUsers]);
    setUserModalOpen(false);
  };

  const applyTemplate = (title: string) => {
    const tpl = EMAIL_TEMPLATES.find((template) => template.title === title);
    if (!tpl) return;
    setSubject(tpl.subject);
    setMessage(tpl.message);
    if (!isHtmlMode && editorRef.current) {
      editorRef.current.innerHTML = tpl.message;
    }
  };

  const handleReset = () => {
    setSelectedUsers([]);
    setSubject('');
    setMessage('');
    setCc('');
    setBcc('');
    setShowCc(false);
    setShowBcc(false);
    setIsHtmlMode(false);
    setShowColorPicker(false);
    setShowHighlightPicker(false);
    if (editorRef.current) {
      editorRef.current.innerHTML = '';
    }
    setTargetType('individual');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (targetType === 'all' && subject.trim() && message.trim()) {
      setConfirmAllOpen(true);
    } else {
      sendEmail();
    }
  };

  const sendEmail = async () => {
    if (targetType === 'individual' && selectedUsers.length === 0) {
      toast.error('Please choose at least one recipient.');
      return;
    }

    if (!subject.trim()) {
      toast.error('Please enter an email subject.');
      return;
    }

    const currentMessage = isHtmlMode ? message : (editorRef.current?.innerHTML || message);
    if (!currentMessage || !currentMessage.trim() || currentMessage === '<p><br></p>') {
      toast.error('Please write a message.');
      return;
    }

    // Validate CC if entered
    let cleanedCc = '';
    if (showCc && cc.trim()) {
      const ccParts = cc.split(/[,;\n\r]+/).map((p) => p.trim()).filter(Boolean);
      for (const part of ccParts) {
        const emailMatch = part.match(/<([^>]+)>/) ? part.match(/<([^>]+)>/)![1].trim() : part.replace(/^[<"']+|[>"']+$/g, '').trim();
        if (!EMAIL_PATTERN.test(emailMatch)) {
          toast.error(`Invalid email in CC: "${part}". Please enter a valid email address (e.g. name@example.com).`);
          return;
        }
      }
      cleanedCc = ccParts.join(', ');
    }

    // Validate BCC if entered
    let cleanedBcc = '';
    if (showBcc && bcc.trim()) {
      const bccParts = bcc.split(/[,;\n\r]+/).map((p) => p.trim()).filter(Boolean);
      for (const part of bccParts) {
        const emailMatch = part.match(/<([^>]+)>/) ? part.match(/<([^>]+)>/)![1].trim() : part.replace(/^[<"']+|[>"']+$/g, '').trim();
        if (!EMAIL_PATTERN.test(emailMatch)) {
          toast.error(`Invalid email in BCC: "${part}". Please enter a valid email address (e.g. name@example.com).`);
          return;
        }
      }
      cleanedBcc = bccParts.join(', ');
    }

    setSending(true);

    try {
      const payload: any = {
        subject: subject.trim(),
        message: currentMessage.trim(),
        logoUrl: window.location.origin + '/logo.png'
      };

      if (showCc && cleanedCc) {
        payload.cc = cleanedCc;
      }
      if (showBcc && cleanedBcc) {
        payload.bcc = cleanedBcc;
      }

      let recipientLogLabel = '';

      if (targetType === 'all') {
        payload.sendToAll = true;
        recipientLogLabel = `All customers (${customerCount})`;
      } else if (selectedUsers.length === 1) {
        payload.email = selectedUsers[0].email.trim();
        payload.recipientName = selectedUsers[0].name?.trim() || '';
        recipientLogLabel = selectedUsers[0].email.trim();
      } else {
        payload.emails = selectedUsers.map((u) => ({
          email: u.email.trim(),
          name: u.name?.trim() || ''
        }));
        recipientLogLabel = `${selectedUsers.length} customers`;
      }

      const res = await fetch(`${API_BASE_URL}/admin/send-email`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`
        },
        body: JSON.stringify(payload)
      });

      const data = await res.json();

      if (res.ok) {
        toast.success(data.message || 'Email sent');
        
        setSentHistory((prev) => [
          {
            id: Date.now().toString(),
            recipient: recipientLogLabel,
            subject: subject.trim(),
            sentAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          },
          ...prev.slice(0, 9)
        ]);

        if (targetType !== 'all') {
          setSubject('');
          setMessage('');
          setCc('');
          setBcc('');
          if (editorRef.current) {
            editorRef.current.innerHTML = '';
          }
        }
      } else {
        toast.error(data.message || 'Failed to send email. Please check server logs.');
      }
    } catch (err: any) {
      console.error('Send Email Error:', err);
      toast.error('Failed to send email. Please try again.');
    } finally {
      setSending(false);
      setConfirmAllOpen(false);
    }
  };

  // The server leaves admins out of "all customers"
  const customerCount = usersList.filter((u) => u.role !== 'admin').length;

  const filteredUsers = usersList.filter(
    (u) =>
      u.email.toLowerCase().includes(userSearchTerm.toLowerCase()) ||
      u.name?.toLowerCase().includes(userSearchTerm.toLowerCase())
  );

  const isEmailInputValid = EMAIL_PATTERN.test(userSearchTerm.trim());
  const closeColorPickers = () => {
    setShowColorPicker(false);
    setShowHighlightPicker(false);
  };

  return (
    <AdminLayout>
      <div className="grid grid-cols-1 xl:grid-cols-5 gap-4 sm:gap-6 items-start">
        <div className="xl:col-span-3 space-y-4 sm:space-y-6 min-w-0">
          <Card
            title="Message"
            action={
              <Select
                value=""
                onChange={applyTemplate}
                placeholder="Use a template"
                ariaLabel="Use a template"
                options={EMAIL_TEMPLATES.map((tpl) => ({ value: tpl.title, label: tpl.title }))}
                className="w-44"
              />
            }
          >
            <form onSubmit={handleSubmit} className="space-y-5">
              <Field label="To" required>
                <div className="inline-flex p-1 bg-slate-100 rounded-lg" role="group" aria-label="Recipients">
                  {(
                    [
                      ['individual', 'Chosen customers'],
                      ['all', `All customers (${customerCount})`],
                    ] as const
                  ).map(([type, label]) => (
                    <button
                      key={type}
                      type="button"
                      aria-pressed={targetType === type}
                      onClick={() => setTargetType(type)}
                      className={`h-7 pointer-coarse:h-9 px-3 rounded-md text-sm font-medium transition-colors cursor-pointer ${
                        targetType === type ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {targetType === 'individual' && (
                  <div className="mt-3 space-y-2.5">
                    <div className="relative flex max-sm:flex-col gap-2" ref={dropdownRef}>
                      <div className="relative flex-1 min-w-0">
                        <Search
                          size={16}
                          className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                        />
                        <input
                          type="text"
                          aria-label="Search a customer or type an email address"
                          placeholder="Name or email address"
                          value={userSearchTerm}
                          onChange={(e) => {
                            setUserSearchTerm(e.target.value);
                            setIsDropdownOpen(true);
                          }}
                          onFocus={() => setIsDropdownOpen(true)}
                          onKeyDown={(e) => {
                            if (e.key === 'Escape') setIsDropdownOpen(false);
                            if (e.key !== 'Enter') return;
                            // Enter picks a recipient instead of sending the email
                            e.preventDefault();
                            if (filteredUsers.length === 1) handleSelectFromDropdown(filteredUsers[0]);
                            else if (isEmailInputValid) handleAddCustomEmail(userSearchTerm);
                          }}
                          className="w-full has-icon"
                        />
                      </div>
                      <Button variant="secondary" onClick={openSelectModal}>
                        Choose from list
                      </Button>

                      {isDropdownOpen && (
                        <div className="absolute left-0 right-0 top-full mt-1.5 z-30 max-h-64 overflow-y-auto overscroll-contain p-1.5 bg-white border border-slate-200 rounded-xl shadow-lg">
                          {loadingUsers && <p className="p-3 text-center text-sm text-slate-500">Loading customers...</p>}
                          {filteredUsers.map((u) => {
                            const isAlreadySelected = selectedUsers.some(
                              (sel) => sel._id === u._id || sel.email.toLowerCase() === u.email.toLowerCase()
                            );
                            return (
                              <button
                                key={u._id}
                                type="button"
                                disabled={isAlreadySelected}
                                onClick={() => handleSelectFromDropdown(u)}
                                className="w-full p-2 rounded-lg flex items-center gap-3 text-left text-sm hover:bg-slate-50 cursor-pointer disabled:cursor-default"
                              >
                                <UserAvatar plain name={u.name || u.email} className="w-8 h-8 text-xs" />
                                <span className="flex-1 min-w-0">
                                  <span className="block text-slate-900 truncate">{u.name || 'Customer'}</span>
                                  <span className="block text-xs text-slate-500 truncate">{u.email}</span>
                                </span>
                                {isAlreadySelected && <span className="text-xs text-slate-500 shrink-0">Added</span>}
                              </button>
                            );
                          })}
                          {!loadingUsers && filteredUsers.length === 0 && !isEmailInputValid && (
                            <p className="p-3 text-center text-sm text-slate-500">
                              No customer found. Type a full email address to add it.
                            </p>
                          )}
                          {isEmailInputValid && !filteredUsers.some((u) => u.email.toLowerCase() === userSearchTerm.trim().toLowerCase()) && (
                            <button
                              type="button"
                              onClick={() => handleAddCustomEmail(userSearchTerm)}
                              className="w-full p-2 rounded-lg text-left text-sm text-slate-900 hover:bg-slate-50 cursor-pointer break-all"
                            >
                              Add {userSearchTerm.trim()}
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {selectedUsers.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 max-h-40 overflow-y-auto">
                        {selectedUsers.map((u) => (
                          <span
                            key={u._id}
                            title={u.email}
                            className="inline-flex items-center gap-1 max-w-full pl-2.5 pr-1 py-0.5 rounded-md bg-slate-100 text-sm text-slate-700"
                          >
                            <span className="truncate">{u.name || u.email}</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveUser(u._id)}
                              aria-label={`Remove ${u.name || u.email}`}
                              className="p-1 rounded text-slate-500 hover:text-slate-900 cursor-pointer shrink-0"
                            >
                              <X size={14} />
                            </button>
                          </span>
                        ))}
                        {selectedUsers.length > 1 && (
                          <Button variant="ghost" size="sm" onClick={handleClearAllRecipients}>
                            Remove all
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </Field>

              {(
                [
                  { label: 'CC', shown: showCc, setShown: setShowCc, value: cc, setValue: setCc },
                  { label: 'BCC', shown: showBcc, setShown: setShowBcc, value: bcc, setValue: setBcc },
                ]
              ).map(
                ({ label, shown, setShown, value, setValue }) =>
                  shown && (
                    <Field key={label} label={label} htmlFor={label} hint="Separate several addresses with commas.">
                      <div className="flex items-center gap-1">
                        <input
                          id={label}
                          type="text"
                          value={value}
                          onChange={(e) => setValue(e.target.value)}
                          className="flex-1 min-w-0"
                        />
                        <IconButton
                          icon={X}
                          label={`Remove ${label}`}
                          onClick={() => {
                            setShown(false);
                            setValue('');
                          }}
                        />
                      </div>
                    </Field>
                  )
              )}
              {(!showCc || !showBcc) && (
                <div className="flex gap-1 -mt-2 -ml-3">
                  {!showCc && (
                    <Button variant="ghost" size="sm" onClick={() => setShowCc(true)}>
                      Add CC
                    </Button>
                  )}
                  {!showBcc && (
                    <Button variant="ghost" size="sm" onClick={() => setShowBcc(true)}>
                      Add BCC
                    </Button>
                  )}
                </div>
              )}

              <Field label="Subject" required htmlFor="subject">
                <input
                  id="subject"
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full"
                />
              </Field>

              <Field label="Text" required>
                <div className="border border-slate-200 rounded-lg focus-within:border-slate-400">
                  <div className="flex flex-wrap items-center gap-0.5 p-1.5 border-b border-slate-200">
                    {!isHtmlMode && (
                      <>
                        <div onMouseDown={saveSelection}>
                          <Select
                            value=""
                            onChange={handleFormatBlock}
                            placeholder="Style"
                            ariaLabel="Text style"
                            className="w-24"
                            hClass="h-8 pointer-coarse:h-10"
                            options={TEXT_STYLES}
                          />
                        </div>
                        <ToolbarDivider />
                        <ToolbarButton icon={Bold} label="Bold" onClick={() => executeCommand('bold')} />
                        <ToolbarButton icon={Italic} label="Italic" onClick={() => executeCommand('italic')} />
                        <ToolbarButton icon={Underline} label="Underline" onClick={() => executeCommand('underline')} />
                        <ToolbarButton
                          icon={Strikethrough}
                          label="Strikethrough"
                          onClick={() => executeCommand('strikeThrough')}
                        />
                        <ToolbarButton icon={Subscript} label="Subscript" onClick={() => executeCommand('subscript')} />
                        <ToolbarButton icon={Superscript} label="Superscript" onClick={() => executeCommand('superscript')} />

                        <div className="relative" ref={colorPickerRef}>
                          <ToolbarButton
                            icon={Palette}
                            label="Text colour"
                            active={showColorPicker}
                            onClick={() => {
                              saveSelection();
                              setShowHighlightPicker(false);
                              setShowColorPicker((prev) => !prev);
                            }}
                          />
                          {showColorPicker && (
                            <div className="absolute left-0 top-full mt-1.5 z-30 w-48 p-3 bg-white border border-slate-200 rounded-xl shadow-lg">
                              <div className="grid grid-cols-5 gap-2">
                                {COLOR_SWATCHES.map((swatch) => (
                                  <button
                                    key={swatch.color}
                                    type="button"
                                    onMouseDown={(e) => e.preventDefault()}
                                    onClick={() => applyColor(swatch.color)}
                                    title={swatch.name}
                                    aria-label={swatch.name}
                                    className="w-6 h-6 rounded-md border border-black/10 cursor-pointer"
                                    style={{ backgroundColor: swatch.color }}
                                  />
                                ))}
                              </div>
                              <label className="flex items-center gap-2 mt-3 text-sm text-slate-600 cursor-pointer">
                                <input
                                  type="color"
                                  value={customTextColor}
                                  onChange={(e) => setCustomTextColor(e.target.value)}
                                  onBlur={(e) => applyColor(e.target.value)}
                                  className="w-7 h-7 p-0.5 rounded-md border border-slate-200 bg-white cursor-pointer"
                                />
                                Other colour
                              </label>
                            </div>
                          )}
                        </div>
                        <div className="relative" ref={highlightPickerRef}>
                          <ToolbarButton
                            icon={Highlighter}
                            label="Highlight"
                            active={showHighlightPicker}
                            onClick={() => {
                              saveSelection();
                              setShowColorPicker(false);
                              setShowHighlightPicker((prev) => !prev);
                            }}
                          />
                          {showHighlightPicker && (
                            <div className="absolute left-0 top-full mt-1.5 z-30 w-44 p-3 grid grid-cols-4 gap-2 bg-white border border-slate-200 rounded-xl shadow-lg">
                              {HIGHLIGHT_SWATCHES.map((swatch) => (
                                <button
                                  key={swatch.name}
                                  type="button"
                                  onMouseDown={(e) => e.preventDefault()}
                                  onClick={() => applyHighlight(swatch.color)}
                                  title={swatch.name}
                                  aria-label={swatch.name}
                                  className="w-7 h-7 rounded-md border border-slate-200 cursor-pointer flex items-center justify-center text-slate-500"
                                  style={{ backgroundColor: swatch.color === 'transparent' ? '#ffffff' : swatch.color }}
                                >
                                  {swatch.color === 'transparent' && <X size={14} />}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                        <ToolbarButton
                          icon={RemoveFormatting}
                          label="Clear formatting"
                          onClick={() => executeCommand('removeFormat')}
                        />
                        <ToolbarDivider />
                        <ToolbarButton icon={List} label="Bullet list" onClick={() => executeCommand('insertUnorderedList')} />
                        <ToolbarButton
                          icon={ListOrdered}
                          label="Numbered list"
                          onClick={() => executeCommand('insertOrderedList')}
                        />
                        <ToolbarButton icon={Outdent} label="Indent less" onClick={() => executeCommand('outdent')} />
                        <ToolbarButton icon={Indent} label="Indent more" onClick={() => executeCommand('indent')} />
                        <ToolbarDivider />
                        <ToolbarButton icon={AlignLeft} label="Align left" onClick={() => executeCommand('justifyLeft')} />
                        <ToolbarButton icon={AlignCenter} label="Align centre" onClick={() => executeCommand('justifyCenter')} />
                        <ToolbarButton icon={AlignRight} label="Align right" onClick={() => executeCommand('justifyRight')} />
                        <ToolbarDivider />
                        <ToolbarButton icon={LinkIcon} label="Insert link" onClick={openLinkWindow} />
                        <ToolbarButton icon={TableIcon} label="Insert table" onClick={handleInsertTable} />
                        <ToolbarDivider />
                        <ToolbarButton icon={Undo} label="Undo" onClick={() => executeCommand('undo')} />
                        <ToolbarButton icon={Redo} label="Redo" onClick={() => executeCommand('redo')} />
                      </>
                    )}
                    <ToolbarButton
                      icon={Code}
                      label={isHtmlMode ? 'Back to the editor' : 'Edit as HTML'}
                      active={isHtmlMode}
                      onClick={toggleHtmlMode}
                    />
                  </div>

                  {isHtmlMode ? (
                    <div className="p-2">
                      <textarea
                        rows={12}
                        aria-label="Email text as HTML"
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        className="w-full font-mono"
                      />
                    </div>
                  ) : (
                    <div
                      ref={editorRef}
                      contentEditable
                      role="textbox"
                      aria-multiline="true"
                      aria-label="Email text"
                      onInput={(e) => {
                        setMessage(e.currentTarget.innerHTML);
                        saveSelection();
                      }}
                      onFocus={closeColorPickers}
                      onKeyUp={saveSelection}
                      onMouseUp={saveSelection}
                      data-placeholder="Write your email here"
                      className="p-3 min-h-64 text-sm leading-relaxed text-slate-800 focus:outline-none break-words"
                    />
                  )}
                </div>
              </Field>

              <div className="flex items-center justify-end gap-2">
                <Button variant="ghost" onClick={handleReset} disabled={sending}>
                  Clear
                </Button>
                <Button type="submit" icon={Send} loading={sending}>
                  {sending
                    ? 'Sending...'
                    : targetType === 'all'
                      ? `Send to all (${customerCount})`
                      : selectedUsers.length > 1
                        ? `Send to ${selectedUsers.length}`
                        : 'Send email'}
                </Button>
              </div>
            </form>
          </Card>

          {sentHistory.length > 0 && (
            <Card title="Sent just now" bodyClassName="">
              <ul className="divide-y divide-slate-100">
                {sentHistory.map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-4 px-4 sm:px-5 py-3 text-sm">
                    <span className="min-w-0">
                      <span className="block text-slate-900 truncate">{item.subject}</span>
                      <span className="block text-xs text-slate-500 truncate">{item.recipient}</span>
                    </span>
                    <span className="text-xs text-slate-500 shrink-0">{item.sentAt}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>

        <Card title="Preview" className="xl:col-span-2 xl:sticky xl:top-20 min-w-0">
          <div className="border border-slate-200 rounded-lg p-5 space-y-4 overflow-x-auto">
            <img src="/logo.png" alt="CosmeGlow" className="h-10 mx-auto object-contain" />
            <div className="pt-4 border-t border-slate-100">
              <p className="text-sm font-semibold text-slate-900 break-words">{subject.trim() || 'Subject'}</p>
              <p className="text-xs text-slate-500 mt-0.5 break-words">
                To:{' '}
                {targetType === 'all'
                  ? 'all customers'
                  : selectedUsers.length === 0
                    ? '—'
                    : selectedUsers.length === 1
                      ? selectedUsers[0].email
                      : `${selectedUsers.length} customers`}
              </p>
            </div>
            {message.trim() ? (
              <div
                className="email-preview-content text-sm text-slate-700 leading-relaxed min-h-32 break-words"
                dangerouslySetInnerHTML={{ __html: message }}
              />
            ) : (
              <p className="text-sm text-slate-500 min-h-32">Your text appears here.</p>
            )}
            <div className="pt-4 border-t border-slate-100 text-center text-xs text-slate-500 space-y-1">
              <p className="text-xs text-slate-500">Need assistance? Contact our support team at support@cosmeglow.com</p>
              <p className="text-xs text-slate-500">© {new Date().getFullYear()} COSMEGLOW. All rights reserved.</p>
            </div>
          </div>
        </Card>
      </div>

      <Modal
        open={userModalOpen}
        onClose={() => setUserModalOpen(false)}
        title="Choose customers"
        footer={
          <>
            <Button variant="secondary" onClick={() => setUserModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={confirmModalSelection}>Done ({tempSelectedIds.length})</Button>
          </>
        }
      >
        <SearchInput
          value={modalSearchTerm}
          onChange={setModalSearchTerm}
          placeholder="Search by name or email"
          className="w-full"
        />
        {modalFilteredUsers.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">No customers found.</p>
        ) : (
          <ul className="mt-2 divide-y divide-slate-100">
            <li>
              <label className="flex items-center gap-3 py-2.5 text-sm font-medium text-slate-900 cursor-pointer">
                <input type="checkbox" checked={isAllModalSelected} onChange={handleToggleSelectAll} className="w-4 h-4" />
                Select all ({modalFilteredUsers.length})
              </label>
            </li>
            {modalFilteredUsers.map((u) => (
              <li key={u._id}>
                <label className="flex items-center gap-3 py-2.5 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={tempSelectedIds.includes(u._id)}
                    onChange={() => toggleUserCheckbox(u._id)}
                    className="w-4 h-4 shrink-0"
                  />
                  <span className="flex-1 min-w-0">
                    <span className="block text-slate-900 truncate">{u.name || 'Customer'}</span>
                    <span className="block text-xs text-slate-500 truncate">{u.email}</span>
                  </span>
                  {!!u.orders && (
                    <span className="text-xs text-slate-500 shrink-0">
                      {u.orders} {u.orders === 1 ? 'order' : 'orders'}
                    </span>
                  )}
                </label>
              </li>
            ))}
          </ul>
        )}
        {withoutEmail > 0 && (
          <p className="pt-3 text-xs text-slate-500">
            {withoutEmail === 1
              ? '1 person without an email address is not listed.'
              : `${withoutEmail} people without an email address are not listed.`}
          </p>
        )}
      </Modal>

      <Modal
        open={linkOpen}
        onClose={() => setLinkOpen(false)}
        title="Insert link"
        width="max-w-sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setLinkOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="link-form">
              Insert
            </Button>
          </>
        }
      >
        <form id="link-form" onSubmit={insertLink}>
          <Field label="Link" required htmlFor="linkUrl">
            <input
              id="linkUrl"
              type="text"
              autoFocus
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              placeholder="https://"
              className="w-full"
            />
          </Field>
        </form>
      </Modal>

      <ConfirmDialog
        open={confirmAllOpen}
        title="Send to all customers"
        message={`Send "${subject.trim()}" to all ${customerCount} customers? This cannot be undone.`}
        confirmLabel="Send to all"
        tone="primary"
        loading={sending}
        onConfirm={sendEmail}
        onCancel={() => setConfirmAllOpen(false)}
      />
    </AdminLayout>
  );
};

export default SendEmail;
