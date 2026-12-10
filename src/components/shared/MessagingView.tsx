import React, { useEffect, useMemo, useState } from 'react';
import { MessageSquare, Send } from 'lucide-react';
import { useRealEstate } from '../../store/realEstateStore';
import { formatDateTime } from '../ui/Primitives';

export function MessagingView({
  partnerRoleFilter,
  initialPartnerId,
}: {
  partnerRoleFilter?: 'TENANT' | 'PROPERTY_MANAGER';
  initialPartnerId?: string | null;
}) {
  const { users, properties, applications, messages, currentUser, sendMessage, markConversationRead } =
    useRealEstate();

  const contacts = useMemo(() => {
    if (!currentUser) return [];
    const others = users.filter((u) => u.id !== currentUser.id && u.status === 'Active');
    if (partnerRoleFilter === 'PROPERTY_MANAGER') {
      return others.filter(
        (u) =>
          u.role === 'PROPERTY_MANAGER' ||
          u.id === initialPartnerId ||
          (u.role === 'ADMIN' && properties.some((p) => p.managerId === u.id))
      );
    }
    if (partnerRoleFilter === 'TENANT') {
      return others.filter(
        (u) =>
          u.role === 'TENANT' ||
          u.id === initialPartnerId ||
          (u.role === 'ADMIN' && applications.some((a) => a.tenantId === u.id))
      );
    }
    return others.filter((u) => u.role !== 'ADMIN');
  }, [users, properties, applications, currentUser, partnerRoleFilter, initialPartnerId]);

  const [selectedPartnerId, setSelectedPartnerId] = useState<string>(
    initialPartnerId || contacts[0]?.id || ''
  );
  const [selectedPropertyId, setSelectedPropertyId] = useState<string>('');
  const [draft, setDraft] = useState('');

  useEffect(() => {
    if (initialPartnerId && contacts.some((c) => c.id === initialPartnerId)) {
      setSelectedPartnerId(initialPartnerId);
    } else if (!contacts.some((c) => c.id === selectedPartnerId) && contacts[0]) {
      setSelectedPartnerId(contacts[0].id);
    }
  }, [initialPartnerId, contacts, selectedPartnerId]);

  useEffect(() => {
    if (selectedPartnerId) {
      markConversationRead(selectedPartnerId);
    }
  }, [selectedPartnerId]);

  if (!currentUser) return null;

  const activePartner = contacts.find((c) => c.id === selectedPartnerId) ?? null;

  const threadMessages = useMemo(() => {
    if (!activePartner) return [];
    return messages
      .filter(
        (m) =>
          (m.senderId === currentUser.id && m.receiverId === activePartner.id) ||
          (m.senderId === activePartner.id && m.receiverId === currentUser.id)
      )
      .sort((a, b) => new Date(a.sentAt).getTime() - new Date(b.sentAt).getTime());
  }, [messages, currentUser.id, activePartner]);

  const relevantProperties = useMemo(() => {
    if (currentUser.role === 'ADMIN') {
      return properties;
    }
    if (currentUser.role === 'PROPERTY_MANAGER') {
      return properties.filter((p) => p.managerId === currentUser.id);
    }
    if (activePartner) {
      return properties.filter((p) => p.managerId === activePartner.id);
    }
    return properties.filter((p) => p.status === 'APPROVED');
  }, [properties, currentUser.id, currentUser.role, activePartner]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePartner || !draft.trim()) return;
    await sendMessage({
      receiverId: activePartner.id,
      propertyId: selectedPropertyId || undefined,
      content: draft,
    });
    setDraft('');
  };

  return (
    <div className="bg-white border border-slate-200 rounded-lg overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[540px]">
      <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70">
          <h3 className="text-sm font-semibold text-slate-900">
            {partnerRoleFilter === 'TENANT' ? 'Tenant Conversations' : 'Property Manager Inbox'}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Direct communication history across listings and leases
          </p>
        </div>

        <div className="divide-y divide-slate-100 flex-1 overflow-y-auto">
          {contacts.length === 0 ? (
            <div className="p-6 text-sm text-slate-500 text-center">No contacts available.</div>
          ) : (
            contacts.map((contact) => {
              const msgs = messages.filter(
                (m) =>
                  (m.senderId === currentUser.id && m.receiverId === contact.id) ||
                  (m.senderId === contact.id && m.receiverId === currentUser.id)
              );
              const lastMsg = msgs[msgs.length - 1];
              const unreadCount = msgs.filter(
                (m) => m.senderId === contact.id && m.receiverId === currentUser.id && !m.isRead
              ).length;
              const isSelected = selectedPartnerId === contact.id;

              return (
                <button
                  key={contact.id}
                  type="button"
                  onClick={() => {
                    setSelectedPartnerId(contact.id);
                    markConversationRead(contact.id);
                  }}
                  className={`w-full text-left px-4 py-3.5 transition-colors ${
                    isSelected ? 'bg-slate-100' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900 truncate">
                      {contact.name}
                    </span>
                    {unreadCount > 0 && (
                      <span className="text-xs font-mono font-semibold text-teal-700 tabular-nums shrink-0">
                        {unreadCount} new
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5 truncate">{contact.email}</div>
                  {lastMsg ? (
                    <div className="mt-1.5 text-xs text-slate-600 line-clamp-1">
                      {lastMsg.senderId === currentUser.id ? 'You: ' : ''}
                      {lastMsg.content}
                    </div>
                  ) : (
                    <div className="mt-1.5 text-xs text-slate-400">No messages yet</div>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>

      <div className="lg:col-span-8 flex flex-col">
        {activePartner ? (
          <>
            <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">{activePartner.name}</h3>
                <p className="text-xs text-slate-500">
                  {activePartner.role.replace('_', ' ')} · {activePartner.phone || activePartner.email}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <label htmlFor="msg-property-context" className="text-xs text-slate-500">
                  Property ref:
                </label>
                <select
                  id="msg-property-context"
                  value={selectedPropertyId}
                  onChange={(e) => setSelectedPropertyId(e.target.value)}
                  className="text-xs border border-slate-200 rounded-md px-2.5 py-1.5 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-700"
                >
                  <option value="">General Inquiry</option>
                  {relevantProperties.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[380px] bg-slate-50/40">
              {threadMessages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12">
                  <MessageSquare className="w-7 h-7 text-slate-300 mb-2" aria-hidden="true" />
                  <p className="text-sm font-medium text-slate-700">
                    Start a conversation with {activePartner.name}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Messages are stored in Firestore and trigger an instant notification.
                  </p>
                </div>
              ) : (
                threadMessages.map((msg) => {
                  const isMine = msg.senderId === currentUser.id;
                  const refProp = msg.propertyId
                    ? properties.find((p) => p.id === msg.propertyId)
                    : null;
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[82%] rounded-lg px-4 py-3 text-sm leading-relaxed ${
                          isMine
                            ? 'bg-slate-900 text-white'
                            : 'bg-white border border-slate-200 text-slate-800'
                        }`}
                      >
                        {refProp && (
                          <div
                            className={`text-[11px] font-medium mb-1 pb-1 border-b ${
                              isMine
                                ? 'border-slate-700 text-slate-300'
                                : 'border-slate-100 text-teal-700'
                            }`}
                          >
                            Re: {refProp.title}
                          </div>
                        )}
                        <p>{msg.content}</p>
                      </div>
                      <span className="mt-1 text-[11px] text-slate-400 tabular-nums">
                        {isMine ? 'You' : activePartner.name} · {formatDateTime(msg.sentAt)}
                      </span>
                    </div>
                  );
                })
              )}
            </div>

            <form
              onSubmit={handleSend}
              className="p-4 border-t border-slate-200 bg-white flex items-center gap-3"
            >
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={`Write a message to ${activePartner.name}...`}
                className="flex-1 text-sm border border-slate-200 rounded-lg px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
              <button
                type="submit"
                disabled={!draft.trim()}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
                <span>Send Message</span>
              </button>
            </form>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center p-8 text-sm text-slate-500">
            Select a contact to view message history.
          </div>
        )}
      </div>
    </div>
  );
}
