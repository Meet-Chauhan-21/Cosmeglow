import React, { useState, useEffect } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import AdminLayout from '../../components/admin/AdminLayout';
import Button from '../../components/admin/Button';
import Card from '../../components/admin/Card';
import ConfirmDialog from '../../components/admin/ConfirmDialog';
import Field from '../../components/admin/Field';
import IconButton from '../../components/admin/IconButton';
import SaveBar from '../../components/admin/SaveBar';
import Tabs from '../../components/admin/Tabs';
import { PageLoading, PageMessage } from '../../components/admin/PageState';
import { useAuth } from '../../context/AuthContext';
import { useStore } from '../../context/StoreContext';
import { API_BASE_URL } from '../../config';

interface LegalSection {
  title: string;
  content: string[];
}

const toSections = (saved?: Partial<LegalSection>[] | null): LegalSection[] =>
  (saved || []).map(({ title, content }) => ({ title: title || '', content: content || [] }));

export const LegalPages: React.FC = () => {
  const { accessToken } = useAuth();
  const { updateLocalSettings } = useStore();
  const [loading, setLoading] = useState(true);
  // Saving the empty lists after a failed load would wipe both pages
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [topicToDelete, setTopicToDelete] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<'privacy' | 'terms'>('privacy');
  
  const [privacyPolicy, setPrivacyPolicy] = useState<LegalSection[]>([]);
  const [termsConditions, setTermsConditions] = useState<LegalSection[]>([]);

  useEffect(() => {
    const fetchLegalData = async () => {
      if (!accessToken) return;
      try {
        const response = await fetch(`${API_BASE_URL}/admin/settings`, {
          headers: { 'Authorization': `Bearer ${accessToken}` }
        });
        if (response.ok) {
          const data = await response.json();
          if (data.settings) {
            setPrivacyPolicy(toSections(data.settings.privacyPolicy));
            setTermsConditions(toSections(data.settings.termsConditions));
            setLoaded(true);
          }
        }
      } catch (error) {
        console.error('Error fetching legal data:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchLegalData();
  }, [accessToken]);

  const handleSave = async () => {
    if (!accessToken) return;
    if ([...privacyPolicy, ...termsConditions].some((topic) => !topic.title.trim())) {
      toast.error('Every section needs a heading.');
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
        body: JSON.stringify({
          privacyPolicy,
          termsConditions
        })
      });

      if (response.ok) {
        updateLocalSettings((await response.json()).settings);
        toast.success('Legal pages saved');
      } else {
        toast.error('Failed to save legal pages');
      }
    } catch (error) {
      console.error('Error saving legal pages:', error);
      toast.error('Failed to save legal pages');
    } finally {
      setSaving(false);
    }
  };

  const topics = activeTab === 'privacy' ? privacyPolicy : termsConditions;
  const setTopics = activeTab === 'privacy' ? setPrivacyPolicy : setTermsConditions;

  const changeTopic = (index: number, change: (topic: LegalSection) => LegalSection) =>
    setTopics((prev) => prev.map((topic, i) => (i === index ? change(topic) : topic)));

  const changeParagraphs = (index: number, change: (paragraphs: string[]) => string[]) =>
    changeTopic(index, (topic) => ({ ...topic, content: change(topic.content) }));

  if (loading || !loaded) {
    return (
      <AdminLayout>
        {loading ? (
          <PageLoading />
        ) : (
          <PageMessage>Legal pages could not be loaded. Please refresh the page.</PageMessage>
        )}
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <Tabs
        label="Legal pages"
        tabs={[
          { id: 'privacy', label: 'Privacy policy' },
          { id: 'terms', label: 'Terms and conditions' },
        ]}
        active={activeTab}
        onChange={setActiveTab}
      />

      <div className="space-y-4">
        {topics.map((topic, index) => (
          <Card key={index}>
            <div className="space-y-4">
              <div className="flex items-end gap-2">
                <Field label="Heading" required htmlFor={`topic-${index}`} className="flex-1">
                  <input
                    id={`topic-${index}`}
                    type="text"
                    value={topic.title}
                    onChange={(e) => changeTopic(index, (prev) => ({ ...prev, title: e.target.value }))}
                    className="w-full"
                  />
                </Field>
                <IconButton
                  icon={Trash2}
                  label={`Delete section ${index + 1}`}
                  tone="danger"
                  onClick={() => setTopicToDelete(index)}
                  className="mb-0.5"
                />
              </div>

              <Field label="Paragraphs">
                <div className="space-y-2">
                  {topic.content.map((paragraph, line) => (
                    <div key={line} className="flex items-start gap-2">
                      <textarea
                        rows={3}
                        value={paragraph}
                        aria-label={`Paragraph ${line + 1} of section ${index + 1}`}
                        onChange={(e) =>
                          changeParagraphs(index, (prev) => prev.map((text, i) => (i === line ? e.target.value : text)))
                        }
                        className="flex-1 min-w-0"
                      />
                      <IconButton
                        icon={Trash2}
                        label={`Delete paragraph ${line + 1}`}
                        tone="danger"
                        disabled={topic.content.length === 1}
                        onClick={() => changeParagraphs(index, (prev) => prev.filter((_, i) => i !== line))}
                        className="mt-0.5"
                      />
                    </div>
                  ))}
                </div>
              </Field>

              <Button variant="ghost" size="sm" icon={Plus} onClick={() => changeParagraphs(index, (prev) => [...prev, ''])}>
                Add paragraph
              </Button>
            </div>
          </Card>
        ))}

        {topics.length === 0 && <PageMessage>This page has no text yet.</PageMessage>}

        <Button variant="secondary" icon={Plus} onClick={() => setTopics((prev) => [...prev, { title: '', content: [''] }])}>
          Add section
        </Button>
      </div>

      <SaveBar>
        <Button onClick={handleSave} loading={saving}>
          Save changes
        </Button>
      </SaveBar>

      <ConfirmDialog
        open={topicToDelete !== null}
        title="Delete section"
        message={`Delete "${(topicToDelete !== null && topics[topicToDelete]?.title) || 'this section'}"? The page changes after you save.`}
        onConfirm={() => {
          setTopics((prev) => prev.filter((_, i) => i !== topicToDelete));
          setTopicToDelete(null);
        }}
        onCancel={() => setTopicToDelete(null)}
      />
    </AdminLayout>
  );
};

export default LegalPages;
