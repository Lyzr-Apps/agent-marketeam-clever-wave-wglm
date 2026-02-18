'use client'

import { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import type { AIAgentResponse } from '@/lib/aiAgent'
import { copyToClipboard } from '@/lib/clipboard'
import { useLyzrAgentEvents } from '@/lib/lyzrAgentEvents'
import { AgentActivityPanel } from '@/components/AgentActivityPanel'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Switch } from '@/components/ui/switch'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  FiSend, FiCopy, FiDownload, FiSettings, FiSearch, FiEdit,
  FiTrash2, FiRefreshCw, FiCheck, FiX, FiChevronDown, FiChevronRight,
  FiFileText, FiImage, FiMail, FiTag, FiTarget, FiTrendingUp,
  FiLayout, FiStar, FiZap, FiMenu, FiPlus, FiArrowLeft, FiClock
} from 'react-icons/fi'
import { HiOutlineSparkles, HiOutlineClipboardCopy, HiOutlinePhotograph, HiOutlinePencilAlt } from 'react-icons/hi'
import { BiPalette } from 'react-icons/bi'

// --- Constants ---
const COORDINATOR_AGENT_ID = '6995d6136f5432d05193e58b'
const GRAPHIC_AGENT_ID = '6995d61369deafab6d5ab749'
const HISTORY_KEY = 'mcc_content_history'

// --- Types ---
interface GeneratedCopy {
  headline?: string
  subject_line?: string
  preview_text?: string
  body?: string
  cta?: string
  variations?: string[]
}

interface SeoAnalysis {
  primary_keywords?: string[]
  secondary_keywords?: string[]
  search_intent?: string
  keyword_density?: string
  readability_score?: string
  seo_score?: string
  competitor_gaps?: string[]
  recommendations?: string[]
}

interface ContentMetadata {
  meta_title?: string
  meta_description?: string
  suggested_tags?: string[]
  word_count?: string
  reading_time?: string
  tone_applied?: string
}

interface CoordinatorResult {
  content_type: string
  generated_copy: GeneratedCopy
  seo_analysis: SeoAnalysis
  metadata: ContentMetadata
}

interface GraphicResult {
  design_description?: string
  design_style?: string
  color_palette?: string
  dimensions?: string
  use_case?: string
}

interface HistoryItem {
  id: string
  timestamp: string
  contentType: string
  topic: string
  audience: string
  keywords: string[]
  tone: string
  result: CoordinatorResult | null
  graphicUrls: string[]
}

interface BrandSettings {
  defaultTone: string
  brandVoice: string
  commonKeywords: string[]
  contentLength: string
}

// --- Sample Data ---
const SAMPLE_COORDINATOR_RESULT: CoordinatorResult = {
  content_type: 'Email Campaign',
  generated_copy: {
    headline: 'Unlock Your Potential with AI-Powered Marketing',
    subject_line: 'Your Marketing Strategy Just Got Smarter',
    preview_text: 'Discover how leading brands are using AI to 3x their conversion rates...',
    body: '## Transform Your Marketing Approach\n\nIn today\'s competitive landscape, staying ahead means embracing innovation. Our AI-powered marketing platform helps you:\n\n- **Analyze customer behavior** in real-time\n- **Personalize content** at scale across all channels\n- **Optimize campaigns** with predictive analytics\n- **Automate workflows** to save 15+ hours per week\n\n### Why Leading Brands Trust Us\n\nOver 2,500 companies have already made the switch. Here is what they are seeing:\n\n1. 340% increase in email open rates\n2. 2.8x improvement in click-through rates\n3. 45% reduction in customer acquisition costs\n\nReady to join them?',
    cta: 'Start Your Free Trial Today',
    variations: [
      'Revolutionize Your Marketing with Intelligent Automation',
      'Smart Marketing, Better Results -- See How AI Can Help',
      'The Future of Marketing Is Here -- Are You Ready?'
    ]
  },
  seo_analysis: {
    primary_keywords: ['AI marketing', 'marketing automation', 'AI-powered marketing'],
    secondary_keywords: ['conversion optimization', 'email marketing', 'predictive analytics', 'personalization'],
    search_intent: 'Commercial investigation -- users evaluating AI marketing solutions',
    keyword_density: '2.4% for primary, 1.1% for secondary',
    readability_score: 'Grade 8 (Flesch-Kincaid) -- accessible to wide audience',
    seo_score: '87/100',
    competitor_gaps: [
      'Most competitors lack real-time analytics positioning',
      'Few address SMB-specific use cases',
      'Integration ecosystem is underrepresented in competitor content'
    ],
    recommendations: [
      'Add schema markup for product reviews',
      'Include case study links for social proof',
      'Target long-tail keyword "AI marketing for small business"',
      'Add FAQ section targeting People Also Ask queries'
    ]
  },
  metadata: {
    meta_title: 'AI-Powered Marketing Platform | Transform Your Strategy',
    meta_description: 'Discover how AI-powered marketing automation can 3x your conversion rates. Trusted by 2,500+ companies. Start your free trial today.',
    suggested_tags: ['ai-marketing', 'automation', 'email-campaign', 'conversion-optimization', 'martech'],
    word_count: '285',
    reading_time: '2 min',
    tone_applied: 'Professional'
  }
}

// --- Utility Helpers ---
function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substring(2, 9)
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## '))
          return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# '))
          return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* '))
          return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line))
          return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part
  )
}

function parseCoordinatorResponse(result: AIAgentResponse): CoordinatorResult | null {
  if (!result.success) return null
  const data = result.response?.result
  if (!data) return null

  let parsed = data
  if (data.result && typeof data.result === 'object') {
    parsed = data.result
  }

  const findField = (obj: any, field: string): any => {
    if (!obj || typeof obj !== 'object') return undefined
    if (obj[field] !== undefined) return obj[field]
    for (const key of Object.keys(obj)) {
      if (typeof obj[key] === 'object') {
        const found = findField(obj[key], field)
        if (found !== undefined) return found
      }
    }
    return undefined
  }

  return {
    content_type: findField(parsed, 'content_type') || '',
    generated_copy: findField(parsed, 'generated_copy') || {},
    seo_analysis: findField(parsed, 'seo_analysis') || {},
    metadata: findField(parsed, 'metadata') || {}
  }
}

function parseGraphicResponse(result: AIAgentResponse) {
  const images = Array.isArray(result?.module_outputs?.artifact_files) ? result.module_outputs!.artifact_files : []
  const textResult: GraphicResult = result?.response?.result && typeof result.response.result === 'object' ? result.response.result as GraphicResult : {}
  return { images, textResult }
}

// --- Loading Steps ---
const CONTENT_LOADING_STEPS = [
  'Researching keywords...',
  'Analyzing competitors...',
  'Writing copy...',
  'Optimizing for SEO...',
  'Finalizing content...'
]

const GRAPHIC_LOADING_STEPS = [
  'Interpreting design brief...',
  'Generating visual...',
  'Applying styles...'
]

// --- Sub Components ---

function LoadingProgress({ steps, currentStep }: { steps: string[]; currentStep: number }) {
  return (
    <div className="space-y-3 p-6">
      {steps.map((step, idx) => (
        <div key={idx} className="flex items-center gap-3">
          <div className={`h-5 w-5 rounded-full flex items-center justify-center text-xs font-medium ${idx < currentStep ? 'bg-primary text-primary-foreground' : idx === currentStep ? 'bg-primary/20 text-primary animate-pulse' : 'bg-muted text-muted-foreground'}`}>
            {idx < currentStep ? <FiCheck className="h-3 w-3" /> : (idx + 1)}
          </div>
          <span className={`text-sm ${idx <= currentStep ? 'text-foreground font-medium' : 'text-muted-foreground'}`}>{step}</span>
        </div>
      ))}
    </div>
  )
}

function OutputSkeleton() {
  return (
    <div className="space-y-4 p-6">
      <Skeleton className="h-6 w-3/4" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-5/6" />
      <Skeleton className="h-20 w-full" />
      <Skeleton className="h-4 w-2/3" />
      <Skeleton className="h-4 w-1/2" />
    </div>
  )
}

function KeywordTagInput({ keywords, setKeywords }: { keywords: string[]; setKeywords: (k: string[]) => void }) {
  const [input, setInput] = useState('')

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && input.trim()) {
      e.preventDefault()
      if (!keywords.includes(input.trim())) {
        setKeywords([...keywords, input.trim()])
      }
      setInput('')
    }
    if (e.key === 'Backspace' && !input && keywords.length > 0) {
      setKeywords(keywords.slice(0, -1))
    }
  }

  const removeKeyword = (idx: number) => {
    setKeywords(keywords.filter((_, i) => i !== idx))
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5 p-2 min-h-[42px] rounded-[0.875rem] border border-border bg-background focus-within:ring-2 focus-within:ring-ring/30 transition-all">
      {keywords.map((kw, idx) => (
        <Badge key={idx} variant="secondary" className="gap-1 pr-1 text-xs">
          {kw}
          <button type="button" onClick={() => removeKeyword(idx)} className="ml-0.5 rounded-full p-0.5 hover:bg-muted-foreground/20 transition-colors">
            <FiX className="h-3 w-3" />
          </button>
        </Badge>
      ))}
      <input
        type="text"
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={keywords.length === 0 ? 'Type keyword and press Enter' : ''}
        className="flex-1 min-w-[120px] text-sm bg-transparent outline-none placeholder:text-muted-foreground"
      />
    </div>
  )
}

function CopyButton({ text, label }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    const ok = await copyToClipboard(text)
    if (ok) {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  return (
    <Button variant="ghost" size="sm" onClick={handleCopy} className="gap-1.5 text-xs h-7">
      {copied ? <FiCheck className="h-3 w-3 text-green-600" /> : <FiCopy className="h-3 w-3" />}
      {label || (copied ? 'Copied' : 'Copy')}
    </Button>
  )
}

function ContentTypeIcon({ type }: { type: string }) {
  const lower = type.toLowerCase()
  if (lower.includes('email')) return <FiMail className="h-4 w-4" />
  if (lower.includes('product')) return <FiTag className="h-4 w-4" />
  if (lower.includes('ad')) return <FiTarget className="h-4 w-4" />
  return <FiFileText className="h-4 w-4" />
}

// --- Main Page ---
export default function Page() {
  // Navigation
  const [activeScreen, setActiveScreen] = useState<'studio' | 'history' | 'settings'>('studio')
  const [sidebarOpen, setSidebarOpen] = useState(true)

  // Sample data toggle
  const [showSample, setShowSample] = useState(false)

  // Content Studio state
  const [contentType, setContentType] = useState('Email Campaign')
  const [topic, setTopic] = useState('')
  const [audience, setAudience] = useState('')
  const [keywords, setKeywords] = useState<string[]>([])
  const [tone, setTone] = useState('Professional')
  const [brandNotes, setBrandNotes] = useState('')

  // Content generation
  const [contentLoading, setContentLoading] = useState(false)
  const [contentLoadingStep, setContentLoadingStep] = useState(0)
  const [contentResult, setContentResult] = useState<CoordinatorResult | null>(null)
  const [contentError, setContentError] = useState<string | null>(null)
  const [outputTab, setOutputTab] = useState('copy')

  // Graphic generation
  const [designPrompt, setDesignPrompt] = useState('')
  const [graphicLoading, setGraphicLoading] = useState(false)
  const [graphicLoadingStep, setGraphicLoadingStep] = useState(0)
  const [graphicImages, setGraphicImages] = useState<{ file_url: string; name?: string; format_type?: string }[]>([])
  const [graphicMeta, setGraphicMeta] = useState<GraphicResult | null>(null)
  const [graphicError, setGraphicError] = useState<string | null>(null)

  // History
  const [history, setHistory] = useState<HistoryItem[]>([])
  const [historyFilter, setHistoryFilter] = useState('All')
  const [historySearch, setHistorySearch] = useState('')
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null)

  // Settings
  const [brandSettings, setBrandSettings] = useState<BrandSettings>({
    defaultTone: 'Professional',
    brandVoice: '',
    commonKeywords: [],
    contentLength: 'Medium'
  })
  const [settingsSaved, setSettingsSaved] = useState(false)

  // Active agent tracking
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [sessionId, setSessionId] = useState<string | null>(null)

  // Agent activity monitoring
  const agentActivity = useLyzrAgentEvents(sessionId)
  const [showActivityPanel, setShowActivityPanel] = useState(false)

  // Loading step interval
  const loadingIntervalRef = useRef<NodeJS.Timeout | null>(null)

  // Load history from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem(HISTORY_KEY)
      if (saved) {
        setHistory(JSON.parse(saved))
      }
    } catch {
      // ignore
    }
  }, [])

  // Load brand settings
  useEffect(() => {
    try {
      const saved = localStorage.getItem('mcc_brand_settings')
      if (saved) {
        setBrandSettings(JSON.parse(saved))
      }
    } catch {
      // ignore
    }
  }, [])

  // Save history to localStorage
  const saveHistory = useCallback((items: HistoryItem[]) => {
    setHistory(items)
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(items))
    } catch {
      // ignore
    }
  }, [])

  // Apply sample data
  useEffect(() => {
    if (showSample) {
      setContentResult(SAMPLE_COORDINATOR_RESULT)
      setTopic('AI-Powered Marketing Platform')
      setAudience('Marketing managers at mid-size B2B companies')
      setKeywords(['AI marketing', 'marketing automation', 'conversion optimization'])
      setTone('Professional')
      setBrandNotes('Emphasize ROI and time savings. Maintain authoritative but approachable tone.')
      setContentType('Email Campaign')
    } else {
      setContentResult(null)
      setTopic('')
      setAudience('')
      setKeywords([])
      setTone(brandSettings.defaultTone || 'Professional')
      setBrandNotes('')
      setGraphicImages([])
      setGraphicMeta(null)
      setDesignPrompt('')
    }
  }, [showSample, brandSettings.defaultTone])

  // Start loading step animation
  const startLoadingSteps = useCallback((steps: string[], setStep: (n: number) => void) => {
    let step = 0
    setStep(0)
    if (loadingIntervalRef.current) clearInterval(loadingIntervalRef.current)
    loadingIntervalRef.current = setInterval(() => {
      step++
      if (step < steps.length) {
        setStep(step)
      } else {
        if (loadingIntervalRef.current) clearInterval(loadingIntervalRef.current)
      }
    }, 3000)
  }, [])

  // Generate content
  const handleGenerateContent = useCallback(async () => {
    if (!topic.trim()) {
      setContentError('Please enter a topic or subject.')
      return
    }
    setContentError(null)
    setContentLoading(true)
    setContentResult(null)
    setActiveAgentId(COORDINATOR_AGENT_ID)
    setOutputTab('copy')
    startLoadingSteps(CONTENT_LOADING_STEPS, setContentLoadingStep)

    agentActivity.reset()
    agentActivity.setProcessing(true)

    const combinedNotes = [brandNotes, brandSettings.brandVoice].filter(Boolean).join('\n')
    const allKeywords = [...new Set([...keywords, ...brandSettings.commonKeywords])]

    const message = `Content Type: ${contentType}
Topic: ${topic}
Target Audience: ${audience || 'General audience'}
Primary Keywords: ${allKeywords.length > 0 ? allKeywords.join(', ') : 'None specified'}
Tone: ${tone}
Content Length: ${brandSettings.contentLength || 'Medium'}
Brand Notes: ${combinedNotes || 'None'}`.trim()

    try {
      const result = await callAIAgent(message, COORDINATOR_AGENT_ID)

      if (result?.session_id) {
        setSessionId(result.session_id)
      }

      const parsed = parseCoordinatorResponse(result)
      if (parsed) {
        setContentResult(parsed)
        // Add to history
        const item: HistoryItem = {
          id: generateId(),
          timestamp: new Date().toISOString(),
          contentType,
          topic,
          audience,
          keywords: [...keywords],
          tone,
          result: parsed,
          graphicUrls: []
        }
        saveHistory([item, ...history])
      } else {
        setContentError(result?.error || result?.response?.message || 'Failed to parse response. Please try again.')
      }
    } catch (err) {
      setContentError(err instanceof Error ? err.message : 'An unexpected error occurred.')
    } finally {
      setContentLoading(false)
      setActiveAgentId(null)
      agentActivity.setProcessing(false)
      if (loadingIntervalRef.current) clearInterval(loadingIntervalRef.current)
    }
  }, [topic, audience, keywords, tone, contentType, brandNotes, brandSettings, history, saveHistory, startLoadingSteps, agentActivity])

  // Variation quick actions
  const handleVariationAction = useCallback(async (instruction: string) => {
    if (!contentResult) return
    setContentLoading(true)
    setContentError(null)
    setActiveAgentId(COORDINATOR_AGENT_ID)
    startLoadingSteps(CONTENT_LOADING_STEPS, setContentLoadingStep)
    agentActivity.reset()
    agentActivity.setProcessing(true)

    const message = `Content Type: ${contentType}
Topic: ${topic}
Target Audience: ${audience || 'General audience'}
Primary Keywords: ${keywords.join(', ')}
Tone: ${tone}
Original Content: ${contentResult.generated_copy?.headline || ''} -- ${contentResult.generated_copy?.body?.substring(0, 200) || ''}
Additional Instructions: ${instruction}`.trim()

    try {
      const result = await callAIAgent(message, COORDINATOR_AGENT_ID)
      if (result?.session_id) setSessionId(result.session_id)
      const parsed = parseCoordinatorResponse(result)
      if (parsed) {
        setContentResult(parsed)
      } else {
        setContentError('Failed to generate variation.')
      }
    } catch (err) {
      setContentError(err instanceof Error ? err.message : 'Error generating variation.')
    } finally {
      setContentLoading(false)
      setActiveAgentId(null)
      agentActivity.setProcessing(false)
      if (loadingIntervalRef.current) clearInterval(loadingIntervalRef.current)
    }
  }, [contentResult, contentType, topic, audience, keywords, tone, startLoadingSteps, agentActivity])

  // Generate graphic
  const handleGenerateGraphic = useCallback(async () => {
    if (!designPrompt.trim()) {
      setGraphicError('Please enter a design prompt.')
      return
    }
    setGraphicError(null)
    setGraphicLoading(true)
    setGraphicImages([])
    setGraphicMeta(null)
    setActiveAgentId(GRAPHIC_AGENT_ID)
    startLoadingSteps(GRAPHIC_LOADING_STEPS, setGraphicLoadingStep)

    const message = `Create a marketing visual: ${designPrompt}
Context: This is for a ${contentType} about "${topic || 'marketing content'}".
Style notes: Professional, modern, eye-catching`.trim()

    try {
      const result = await callAIAgent(message, GRAPHIC_AGENT_ID)
      if (result?.session_id && !sessionId) setSessionId(result.session_id)
      const { images, textResult } = parseGraphicResponse(result)
      if (images.length > 0) {
        setGraphicImages(images)
        setGraphicMeta(textResult)
      } else if (textResult?.design_description) {
        setGraphicMeta(textResult)
        setGraphicError('Design details generated, but no image was produced. Try a more specific prompt.')
      } else {
        setGraphicError(result?.error || 'Failed to generate graphic. Please try again.')
      }
    } catch (err) {
      setGraphicError(err instanceof Error ? err.message : 'Error generating graphic.')
    } finally {
      setGraphicLoading(false)
      setActiveAgentId(null)
      if (loadingIntervalRef.current) clearInterval(loadingIntervalRef.current)
    }
  }, [designPrompt, contentType, topic, sessionId, startLoadingSteps])

  // History helpers
  const filteredHistory = useMemo(() => {
    return history.filter(item => {
      const matchesFilter = historyFilter === 'All' || item.contentType === historyFilter
      const matchesSearch = !historySearch || item.topic.toLowerCase().includes(historySearch.toLowerCase()) || (Array.isArray(item.keywords) && item.keywords.some(k => k.toLowerCase().includes(historySearch.toLowerCase())))
      return matchesFilter && matchesSearch
    })
  }, [history, historyFilter, historySearch])

  const handleDeleteHistory = useCallback((id: string) => {
    saveHistory(history.filter(h => h.id !== id))
  }, [history, saveHistory])

  const handleReopenInStudio = useCallback((item: HistoryItem) => {
    setTopic(item.topic)
    setAudience(item.audience)
    setKeywords(item.keywords || [])
    setTone(item.tone)
    setContentType(item.contentType)
    setContentResult(item.result)
    setActiveScreen('studio')
    setShowSample(false)
  }, [])

  // Save settings
  const handleSaveSettings = useCallback(() => {
    try {
      localStorage.setItem('mcc_brand_settings', JSON.stringify(brandSettings))
      setSettingsSaved(true)
      setTimeout(() => setSettingsSaved(false), 2000)
    } catch {
      // ignore
    }
  }, [brandSettings])

  // Content type options
  const contentTypes = ['Email Campaign', 'Product Description', 'Ad Copy']
  const toneOptions = ['Professional', 'Casual', 'Persuasive', 'Playful']
  const variationActions = [
    { label: 'More Formal', instruction: 'Make the tone more formal and authoritative. Use professional language.' },
    { label: 'Shorter', instruction: 'Make the copy significantly shorter and more concise. Keep the key message.' },
    { label: 'Add CTA', instruction: 'Add a stronger, more compelling call-to-action. Make it urgent.' },
    { label: 'More Persuasive', instruction: 'Make the copy more persuasive with stronger emotional triggers and social proof.' }
  ]

  // Displayed result (sample or real)
  const displayedResult = showSample ? SAMPLE_COORDINATOR_RESULT : contentResult

  return (
    <div className="h-screen flex overflow-hidden font-sans" style={{ background: 'linear-gradient(135deg, hsl(30 50% 97%) 0%, hsl(20 45% 95%) 35%, hsl(40 40% 96%) 70%, hsl(15 35% 97%) 100%)' }}>
      {/* Sidebar */}
      <aside className={`${sidebarOpen ? 'w-[240px]' : 'w-[60px]'} flex-shrink-0 flex flex-col border-r border-border backdrop-blur-[16px] bg-white/60 transition-all duration-300`}>
        {/* Sidebar Header */}
        <div className="p-4 flex items-center gap-3">
          <button onClick={() => setSidebarOpen(!sidebarOpen)} className="p-1.5 rounded-lg hover:bg-muted transition-colors">
            <FiMenu className="h-5 w-5 text-foreground" />
          </button>
          {sidebarOpen && (
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center">
                <HiOutlineSparkles className="h-4 w-4 text-primary-foreground" />
              </div>
              <div>
                <h1 className="text-sm font-semibold tracking-tight text-foreground leading-none">Marketing</h1>
                <p className="text-[11px] text-muted-foreground">Command Center</p>
              </div>
            </div>
          )}
        </div>

        <Separator />

        {/* Nav Items */}
        <nav className="flex-1 p-2 space-y-1">
          <button
            onClick={() => setActiveScreen('studio')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-[0.875rem] text-sm font-medium transition-all ${activeScreen === 'studio' ? 'bg-primary text-primary-foreground shadow-md' : 'text-foreground hover:bg-muted'}`}
          >
            <HiOutlinePencilAlt className="h-4 w-4 flex-shrink-0" />
            {sidebarOpen && 'Content Studio'}
          </button>
          <button
            onClick={() => setActiveScreen('history')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-[0.875rem] text-sm font-medium transition-all ${activeScreen === 'history' ? 'bg-primary text-primary-foreground shadow-md' : 'text-foreground hover:bg-muted'}`}
          >
            <FiClock className="h-4 w-4 flex-shrink-0" />
            {sidebarOpen && 'History'}
          </button>
          <button
            onClick={() => setActiveScreen('settings')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-[0.875rem] text-sm font-medium transition-all ${activeScreen === 'settings' ? 'bg-primary text-primary-foreground shadow-md' : 'text-foreground hover:bg-muted'}`}
          >
            <FiSettings className="h-4 w-4 flex-shrink-0" />
            {sidebarOpen && 'Settings'}
          </button>
        </nav>

        {/* Agent Info */}
        {sidebarOpen && (
          <div className="p-3">
            <div className="backdrop-blur-[16px] bg-white/50 border border-white/[0.18] rounded-[0.875rem] p-3 space-y-2">
              <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Agents</p>
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <div className={`h-2 w-2 rounded-full flex-shrink-0 ${activeAgentId === COORDINATOR_AGENT_ID ? 'bg-green-500 animate-pulse' : 'bg-muted-foreground/40'}`} />
                  <span className="text-xs text-foreground truncate">Marketing Coordinator</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className={`h-2 w-2 rounded-full flex-shrink-0 ${activeAgentId === GRAPHIC_AGENT_ID ? 'bg-green-500 animate-pulse' : 'bg-muted-foreground/40'}`} />
                  <span className="text-xs text-foreground truncate">Graphic Designer</span>
                </div>
                <Separator className="my-1" />
                <p className="text-[10px] text-muted-foreground">Sub-agents (managed):</p>
                <div className="flex items-center gap-2 pl-2">
                  <div className="h-1.5 w-1.5 rounded-full bg-muted-foreground/30 flex-shrink-0" />
                  <span className="text-[11px] text-muted-foreground truncate">SEO Analyst</span>
                </div>
                <div className="flex items-center gap-2 pl-2">
                  <div className="h-1.5 w-1.5 rounded-full bg-muted-foreground/30 flex-shrink-0" />
                  <span className="text-[11px] text-muted-foreground truncate">Content Writer</span>
                </div>
              </div>
            </div>

            {/* Activity Panel Toggle */}
            <button
              onClick={() => setShowActivityPanel(!showActivityPanel)}
              className="mt-2 w-full flex items-center gap-2 px-3 py-2 rounded-[0.875rem] text-xs font-medium text-muted-foreground hover:bg-muted transition-colors"
            >
              <FiZap className="h-3.5 w-3.5" />
              {showActivityPanel ? 'Hide Activity' : 'Agent Activity'}
            </button>
          </div>
        )}
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Bar */}
        <header className="flex items-center justify-between px-6 py-3 border-b border-border backdrop-blur-[16px] bg-white/40 flex-shrink-0">
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            {activeScreen === 'studio' && 'Content Studio'}
            {activeScreen === 'history' && 'Content History'}
            {activeScreen === 'settings' && 'Settings'}
          </h2>
          <div className="flex items-center gap-3">
            <Label htmlFor="sample-toggle" className="text-xs text-muted-foreground cursor-pointer">Sample Data</Label>
            <Switch
              id="sample-toggle"
              checked={showSample}
              onCheckedChange={setShowSample}
            />
          </div>
        </header>

        {/* Screen Content */}
        <div className="flex-1 overflow-hidden flex">
          <div className="flex-1 overflow-y-auto">
            {/* === CONTENT STUDIO === */}
            {activeScreen === 'studio' && (
              <div className="p-6 flex gap-6 min-h-full">
                {/* Left Column - Brief Form */}
                <div className="w-[40%] flex-shrink-0 space-y-4">
                  {/* Content Type Selector */}
                  <Card className="backdrop-blur-[16px] bg-white/75 border border-white/[0.18] shadow-md">
                    <CardContent className="p-5">
                      <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3 block">Content Type</Label>
                      <div className="flex gap-2">
                        {contentTypes.map(ct => (
                          <button
                            key={ct}
                            onClick={() => setContentType(ct)}
                            className={`flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-medium transition-all ${contentType === ct ? 'bg-primary text-primary-foreground shadow-md' : 'bg-muted text-muted-foreground hover:bg-muted/80'}`}
                          >
                            <ContentTypeIcon type={ct} />
                            {ct}
                          </button>
                        ))}
                      </div>
                    </CardContent>
                  </Card>

                  {/* Brief Form */}
                  <Card className="backdrop-blur-[16px] bg-white/75 border border-white/[0.18] shadow-md">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-base font-semibold tracking-tight flex items-center gap-2">
                        <FiEdit className="h-4 w-4 text-primary" />
                        Content Brief
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="space-y-1.5">
                        <Label htmlFor="topic" className="text-xs font-medium">Topic / Subject *</Label>
                        <Input
                          id="topic"
                          placeholder="e.g., AI-Powered Marketing Platform Launch"
                          value={topic}
                          onChange={(e) => setTopic(e.target.value)}
                          className="bg-background/50"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="audience" className="text-xs font-medium">Target Audience</Label>
                        <Input
                          id="audience"
                          placeholder="e.g., Marketing managers at B2B companies"
                          value={audience}
                          onChange={(e) => setAudience(e.target.value)}
                          className="bg-background/50"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label className="text-xs font-medium">Primary Keywords</Label>
                        <KeywordTagInput keywords={keywords} setKeywords={setKeywords} />
                      </div>

                      <div className="space-y-1.5">
                        <Label className="text-xs font-medium">Tone</Label>
                        <Select value={tone} onValueChange={setTone}>
                          <SelectTrigger className="bg-background/50">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {toneOptions.map(t => (
                              <SelectItem key={t} value={t}>{t}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="notes" className="text-xs font-medium">Brand Notes</Label>
                        <Textarea
                          id="notes"
                          placeholder="Any specific brand guidelines, messaging points, or context..."
                          value={brandNotes}
                          onChange={(e) => setBrandNotes(e.target.value)}
                          rows={3}
                          className="bg-background/50 resize-none"
                        />
                      </div>

                      {contentError && (
                        <div className="flex items-start gap-2 p-3 rounded-[0.875rem] bg-destructive/10 text-destructive text-xs">
                          <FiX className="h-4 w-4 flex-shrink-0 mt-0.5" />
                          <span>{contentError}</span>
                        </div>
                      )}

                      <Button
                        onClick={handleGenerateContent}
                        disabled={contentLoading || !topic.trim()}
                        className="w-full gap-2 font-semibold shadow-md"
                      >
                        {contentLoading ? (
                          <>
                            <FiRefreshCw className="h-4 w-4 animate-spin" />
                            Generating...
                          </>
                        ) : (
                          <>
                            <HiOutlineSparkles className="h-4 w-4" />
                            Generate Content
                          </>
                        )}
                      </Button>
                    </CardContent>
                  </Card>

                  {/* Graphic Designer Section */}
                  <Card className="backdrop-blur-[16px] bg-white/75 border border-white/[0.18] shadow-md">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-base font-semibold tracking-tight flex items-center gap-2">
                        <HiOutlinePhotograph className="h-4 w-4 text-primary" />
                        Visual Design
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="space-y-1.5">
                        <Label htmlFor="design-prompt" className="text-xs font-medium">Design Prompt</Label>
                        <Textarea
                          id="design-prompt"
                          placeholder="Describe the visual you need, e.g., 'Email hero banner with gradient background and bold typography'"
                          value={designPrompt}
                          onChange={(e) => setDesignPrompt(e.target.value)}
                          rows={3}
                          className="bg-background/50 resize-none"
                        />
                      </div>

                      {graphicError && (
                        <div className="flex items-start gap-2 p-3 rounded-[0.875rem] bg-destructive/10 text-destructive text-xs">
                          <FiX className="h-4 w-4 flex-shrink-0 mt-0.5" />
                          <span>{graphicError}</span>
                        </div>
                      )}

                      <Button
                        onClick={handleGenerateGraphic}
                        disabled={graphicLoading || !designPrompt.trim()}
                        variant="secondary"
                        className="w-full gap-2 font-medium"
                      >
                        {graphicLoading ? (
                          <>
                            <FiRefreshCw className="h-4 w-4 animate-spin" />
                            Generating Visual...
                          </>
                        ) : (
                          <>
                            <FiImage className="h-4 w-4" />
                            Generate Graphic
                          </>
                        )}
                      </Button>

                      {/* Graphic Loading */}
                      {graphicLoading && (
                        <LoadingProgress steps={GRAPHIC_LOADING_STEPS} currentStep={graphicLoadingStep} />
                      )}

                      {/* Graphic Result */}
                      {graphicImages.length > 0 && (
                        <div className="space-y-3">
                          {graphicImages.map((img, idx) => (
                            <div key={idx} className="rounded-[0.875rem] overflow-hidden border border-border bg-background/50">
                              <img
                                src={img.file_url}
                                alt={img.name || `Generated design ${idx + 1}`}
                                className="w-full h-auto object-contain"
                              />
                              <div className="p-3 flex items-center justify-between">
                                <span className="text-xs text-muted-foreground">{img.name || 'Generated Design'}</span>
                                <a
                                  href={img.file_url}
                                  download
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-xs text-primary font-medium hover:underline"
                                >
                                  <FiDownload className="h-3 w-3" />
                                  Download
                                </a>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Graphic Meta */}
                      {graphicMeta && (graphicMeta.design_description || graphicMeta.design_style) && (
                        <div className="p-3 rounded-[0.875rem] bg-muted/50 space-y-1.5 text-xs">
                          {graphicMeta.design_description && (
                            <div><span className="font-medium text-foreground">Description:</span> <span className="text-muted-foreground">{graphicMeta.design_description}</span></div>
                          )}
                          {graphicMeta.design_style && (
                            <div><span className="font-medium text-foreground">Style:</span> <span className="text-muted-foreground">{graphicMeta.design_style}</span></div>
                          )}
                          {graphicMeta.color_palette && (
                            <div className="flex items-center gap-1"><BiPalette className="h-3 w-3 text-foreground" /><span className="font-medium text-foreground">Colors:</span> <span className="text-muted-foreground">{graphicMeta.color_palette}</span></div>
                          )}
                          {graphicMeta.dimensions && (
                            <div><span className="font-medium text-foreground">Dimensions:</span> <span className="text-muted-foreground">{graphicMeta.dimensions}</span></div>
                          )}
                          {graphicMeta.use_case && (
                            <div><span className="font-medium text-foreground">Use Case:</span> <span className="text-muted-foreground">{graphicMeta.use_case}</span></div>
                          )}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>

                {/* Right Column - Output Panel */}
                <div className="flex-1 min-w-0 space-y-4">
                  {/* Output Card */}
                  <Card className="backdrop-blur-[16px] bg-white/75 border border-white/[0.18] shadow-md flex-1">
                    <Tabs value={outputTab} onValueChange={setOutputTab}>
                      <div className="flex items-center justify-between px-5 pt-4 pb-0">
                        <TabsList className="bg-muted/50">
                          <TabsTrigger value="copy" className="gap-1.5 text-xs"><HiOutlineClipboardCopy className="h-3.5 w-3.5" />Copy</TabsTrigger>
                          <TabsTrigger value="seo" className="gap-1.5 text-xs"><FiTrendingUp className="h-3.5 w-3.5" />SEO Insights</TabsTrigger>
                          <TabsTrigger value="meta" className="gap-1.5 text-xs"><FiTag className="h-3.5 w-3.5" />Meta</TabsTrigger>
                        </TabsList>
                        {displayedResult && (
                          <Badge variant="secondary" className="text-xs gap-1">
                            <ContentTypeIcon type={displayedResult.content_type || contentType} />
                            {displayedResult.content_type || contentType}
                          </Badge>
                        )}
                      </div>

                      {/* Content Loading State */}
                      {contentLoading && (
                        <div className="p-4">
                          <LoadingProgress steps={CONTENT_LOADING_STEPS} currentStep={contentLoadingStep} />
                          <OutputSkeleton />
                        </div>
                      )}

                      {/* No Result */}
                      {!contentLoading && !displayedResult && (
                        <div className="flex flex-col items-center justify-center py-20 px-8 text-center">
                          <div className="h-16 w-16 rounded-2xl bg-muted flex items-center justify-center mb-4">
                            <HiOutlineSparkles className="h-7 w-7 text-muted-foreground" />
                          </div>
                          <h3 className="text-base font-semibold text-foreground mb-1">Ready to Create</h3>
                          <p className="text-sm text-muted-foreground max-w-sm leading-relaxed">
                            Fill in the content brief on the left and click Generate Content to get SEO-optimized copy, analysis, and metadata.
                          </p>
                        </div>
                      )}

                      {/* Results */}
                      {!contentLoading && displayedResult && (
                        <>
                          {/* Copy Tab */}
                          <TabsContent value="copy" className="mt-0">
                            <ScrollArea className="h-[calc(100vh-320px)]">
                              <div className="p-5 space-y-5">
                                {/* Headline */}
                                {displayedResult.generated_copy?.headline && (
                                  <div className="space-y-1">
                                    <div className="flex items-center justify-between">
                                      <Label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Headline</Label>
                                      <CopyButton text={displayedResult.generated_copy.headline} />
                                    </div>
                                    <p className="text-lg font-semibold tracking-tight text-foreground leading-tight">{displayedResult.generated_copy.headline}</p>
                                  </div>
                                )}

                                {/* Subject Line */}
                                {displayedResult.generated_copy?.subject_line && (
                                  <div className="p-3 rounded-[0.875rem] bg-primary/5 border border-primary/10 space-y-1">
                                    <div className="flex items-center justify-between">
                                      <Label className="text-[11px] font-semibold text-primary uppercase tracking-wider">Subject Line</Label>
                                      <CopyButton text={displayedResult.generated_copy.subject_line} />
                                    </div>
                                    <p className="text-sm font-medium text-foreground">{displayedResult.generated_copy.subject_line}</p>
                                  </div>
                                )}

                                {/* Preview Text */}
                                {displayedResult.generated_copy?.preview_text && (
                                  <div className="space-y-1">
                                    <div className="flex items-center justify-between">
                                      <Label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Preview Text</Label>
                                      <CopyButton text={displayedResult.generated_copy.preview_text} />
                                    </div>
                                    <p className="text-sm text-muted-foreground italic">{displayedResult.generated_copy.preview_text}</p>
                                  </div>
                                )}

                                <Separator />

                                {/* Body */}
                                {displayedResult.generated_copy?.body && (
                                  <div className="space-y-2">
                                    <div className="flex items-center justify-between">
                                      <Label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Body Content</Label>
                                      <CopyButton text={displayedResult.generated_copy.body} />
                                    </div>
                                    <div className="p-4 rounded-[0.875rem] bg-background/60 border border-border text-foreground leading-relaxed">
                                      {renderMarkdown(displayedResult.generated_copy.body)}
                                    </div>
                                  </div>
                                )}

                                {/* CTA */}
                                {displayedResult.generated_copy?.cta && (
                                  <div className="space-y-1">
                                    <Label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Call to Action</Label>
                                    <div className="flex items-center gap-2">
                                      <div className="inline-flex items-center px-4 py-2 rounded-full bg-primary text-primary-foreground text-sm font-semibold">
                                        {displayedResult.generated_copy.cta}
                                      </div>
                                      <CopyButton text={displayedResult.generated_copy.cta} />
                                    </div>
                                  </div>
                                )}

                                {/* Variations */}
                                {Array.isArray(displayedResult.generated_copy?.variations) && displayedResult.generated_copy.variations.length > 0 && (
                                  <div className="space-y-2">
                                    <Label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Alternative Variations</Label>
                                    <div className="space-y-2">
                                      {displayedResult.generated_copy.variations.map((v, idx) => (
                                        <div key={idx} className="flex items-center justify-between p-3 rounded-[0.875rem] bg-muted/40 border border-border">
                                          <span className="text-sm text-foreground">{v}</span>
                                          <CopyButton text={v} />
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>
                            </ScrollArea>
                          </TabsContent>

                          {/* SEO Tab */}
                          <TabsContent value="seo" className="mt-0">
                            <ScrollArea className="h-[calc(100vh-320px)]">
                              <div className="p-5 space-y-5">
                                {/* Score Banner */}
                                {displayedResult.seo_analysis?.seo_score && (
                                  <div className="flex items-center gap-4 p-4 rounded-[0.875rem] bg-primary/5 border border-primary/10">
                                    <div className="h-14 w-14 rounded-2xl bg-primary flex items-center justify-center shadow-lg shadow-primary/20">
                                      <span className="text-lg font-bold text-primary-foreground">{displayedResult.seo_analysis.seo_score}</span>
                                    </div>
                                    <div>
                                      <p className="text-sm font-semibold text-foreground">SEO Score</p>
                                      <p className="text-xs text-muted-foreground">Overall optimization rating</p>
                                    </div>
                                  </div>
                                )}

                                {/* Readability & Density Row */}
                                <div className="grid grid-cols-2 gap-3">
                                  {displayedResult.seo_analysis?.readability_score && (
                                    <div className="p-3 rounded-[0.875rem] bg-muted/40 border border-border">
                                      <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">Readability</p>
                                      <p className="text-sm font-medium text-foreground">{displayedResult.seo_analysis.readability_score}</p>
                                    </div>
                                  )}
                                  {displayedResult.seo_analysis?.keyword_density && (
                                    <div className="p-3 rounded-[0.875rem] bg-muted/40 border border-border">
                                      <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">Keyword Density</p>
                                      <p className="text-sm font-medium text-foreground">{displayedResult.seo_analysis.keyword_density}</p>
                                    </div>
                                  )}
                                </div>

                                {/* Search Intent */}
                                {displayedResult.seo_analysis?.search_intent && (
                                  <div className="p-3 rounded-[0.875rem] bg-muted/40 border border-border">
                                    <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">Search Intent</p>
                                    <p className="text-sm text-foreground">{displayedResult.seo_analysis.search_intent}</p>
                                  </div>
                                )}

                                {/* Primary Keywords */}
                                {Array.isArray(displayedResult.seo_analysis?.primary_keywords) && displayedResult.seo_analysis.primary_keywords.length > 0 && (
                                  <div className="space-y-2">
                                    <Label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Primary Keywords</Label>
                                    <div className="flex flex-wrap gap-1.5">
                                      {displayedResult.seo_analysis.primary_keywords.map((kw, idx) => (
                                        <Badge key={idx} className="text-xs bg-primary/10 text-primary border-primary/20 hover:bg-primary/20">{kw}</Badge>
                                      ))}
                                    </div>
                                  </div>
                                )}

                                {/* Secondary Keywords */}
                                {Array.isArray(displayedResult.seo_analysis?.secondary_keywords) && displayedResult.seo_analysis.secondary_keywords.length > 0 && (
                                  <div className="space-y-2">
                                    <Label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Secondary Keywords</Label>
                                    <div className="flex flex-wrap gap-1.5">
                                      {displayedResult.seo_analysis.secondary_keywords.map((kw, idx) => (
                                        <Badge key={idx} variant="secondary" className="text-xs">{kw}</Badge>
                                      ))}
                                    </div>
                                  </div>
                                )}

                                {/* Competitor Gaps */}
                                {Array.isArray(displayedResult.seo_analysis?.competitor_gaps) && displayedResult.seo_analysis.competitor_gaps.length > 0 && (
                                  <div className="space-y-2">
                                    <Label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Competitor Gaps</Label>
                                    <div className="space-y-1.5">
                                      {displayedResult.seo_analysis.competitor_gaps.map((gap, idx) => (
                                        <div key={idx} className="flex items-start gap-2 text-sm text-foreground">
                                          <FiTarget className="h-3.5 w-3.5 text-primary mt-0.5 flex-shrink-0" />
                                          <span>{gap}</span>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}

                                {/* Recommendations */}
                                {Array.isArray(displayedResult.seo_analysis?.recommendations) && displayedResult.seo_analysis.recommendations.length > 0 && (
                                  <div className="space-y-2">
                                    <Label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Recommendations</Label>
                                    <div className="space-y-1.5">
                                      {displayedResult.seo_analysis.recommendations.map((rec, idx) => (
                                        <div key={idx} className="flex items-start gap-2 text-sm text-foreground">
                                          <FiStar className="h-3.5 w-3.5 text-amber-500 mt-0.5 flex-shrink-0" />
                                          <span>{rec}</span>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>
                            </ScrollArea>
                          </TabsContent>

                          {/* Meta Tab */}
                          <TabsContent value="meta" className="mt-0">
                            <ScrollArea className="h-[calc(100vh-320px)]">
                              <div className="p-5 space-y-5">
                                {/* Meta Title */}
                                {displayedResult.metadata?.meta_title && (
                                  <div className="space-y-1">
                                    <div className="flex items-center justify-between">
                                      <Label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Meta Title</Label>
                                      <CopyButton text={displayedResult.metadata.meta_title} />
                                    </div>
                                    <p className="text-sm font-medium text-blue-600">{displayedResult.metadata.meta_title}</p>
                                    <p className="text-[11px] text-muted-foreground">{(displayedResult.metadata.meta_title?.length ?? 0)} characters</p>
                                  </div>
                                )}

                                {/* Meta Description */}
                                {displayedResult.metadata?.meta_description && (
                                  <div className="space-y-1">
                                    <div className="flex items-center justify-between">
                                      <Label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Meta Description</Label>
                                      <CopyButton text={displayedResult.metadata.meta_description} />
                                    </div>
                                    <p className="text-sm text-foreground">{displayedResult.metadata.meta_description}</p>
                                    <p className="text-[11px] text-muted-foreground">{(displayedResult.metadata.meta_description?.length ?? 0)} characters</p>
                                  </div>
                                )}

                                {/* Search Preview */}
                                {(displayedResult.metadata?.meta_title || displayedResult.metadata?.meta_description) && (
                                  <div className="space-y-1.5">
                                    <Label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Search Preview</Label>
                                    <div className="p-4 rounded-[0.875rem] bg-white border border-border shadow-sm">
                                      <p className="text-base text-blue-700 font-medium truncate">{displayedResult.metadata?.meta_title ?? ''}</p>
                                      <p className="text-xs text-green-700 mt-0.5">example.com/page</p>
                                      <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{displayedResult.metadata?.meta_description ?? ''}</p>
                                    </div>
                                  </div>
                                )}

                                <Separator />

                                {/* Tags */}
                                {Array.isArray(displayedResult.metadata?.suggested_tags) && displayedResult.metadata.suggested_tags.length > 0 && (
                                  <div className="space-y-2">
                                    <Label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Suggested Tags</Label>
                                    <div className="flex flex-wrap gap-1.5">
                                      {displayedResult.metadata.suggested_tags.map((tag, idx) => (
                                        <Badge key={idx} variant="outline" className="text-xs gap-1">
                                          <FiTag className="h-2.5 w-2.5" />
                                          {tag}
                                        </Badge>
                                      ))}
                                    </div>
                                  </div>
                                )}

                                {/* Stats Row */}
                                <div className="grid grid-cols-3 gap-3">
                                  {displayedResult.metadata?.word_count && (
                                    <div className="p-3 rounded-[0.875rem] bg-muted/40 border border-border text-center">
                                      <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Words</p>
                                      <p className="text-lg font-bold text-foreground mt-1">{displayedResult.metadata.word_count}</p>
                                    </div>
                                  )}
                                  {displayedResult.metadata?.reading_time && (
                                    <div className="p-3 rounded-[0.875rem] bg-muted/40 border border-border text-center">
                                      <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Reading</p>
                                      <p className="text-lg font-bold text-foreground mt-1">{displayedResult.metadata.reading_time}</p>
                                    </div>
                                  )}
                                  {displayedResult.metadata?.tone_applied && (
                                    <div className="p-3 rounded-[0.875rem] bg-muted/40 border border-border text-center">
                                      <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Tone</p>
                                      <p className="text-sm font-semibold text-foreground mt-1">{displayedResult.metadata.tone_applied}</p>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </ScrollArea>
                          </TabsContent>
                        </>
                      )}
                    </Tabs>
                  </Card>

                  {/* Variation Quick Actions */}
                  {displayedResult && !contentLoading && (
                    <Card className="backdrop-blur-[16px] bg-white/75 border border-white/[0.18] shadow-md">
                      <CardContent className="p-4">
                        <Label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-3 block">Quick Variations</Label>
                        <div className="flex flex-wrap gap-2">
                          {variationActions.map(va => (
                            <Button
                              key={va.label}
                              variant="outline"
                              size="sm"
                              className="text-xs gap-1.5 rounded-full"
                              onClick={() => handleVariationAction(va.instruction)}
                              disabled={contentLoading || showSample}
                            >
                              <FiRefreshCw className="h-3 w-3" />
                              {va.label}
                            </Button>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  )}
                </div>
              </div>
            )}

            {/* === CONTENT HISTORY === */}
            {activeScreen === 'history' && (
              <div className="p-6 space-y-4">
                {/* Filter Bar */}
                <Card className="backdrop-blur-[16px] bg-white/75 border border-white/[0.18] shadow-md">
                  <CardContent className="p-4">
                    <div className="flex items-center gap-4 flex-wrap">
                      <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                        <FiSearch className="h-4 w-4 text-muted-foreground" />
                        <Input
                          placeholder="Search by topic or keyword..."
                          value={historySearch}
                          onChange={(e) => setHistorySearch(e.target.value)}
                          className="bg-background/50"
                        />
                      </div>
                      <div className="flex gap-1.5">
                        {['All', ...contentTypes].map(filter => (
                          <button
                            key={filter}
                            onClick={() => setHistoryFilter(filter)}
                            className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all ${historyFilter === filter ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-muted/80'}`}
                          >
                            {filter}
                          </button>
                        ))}
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* History List */}
                {filteredHistory.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-20 text-center">
                    <div className="h-16 w-16 rounded-2xl bg-muted flex items-center justify-center mb-4">
                      <FiClock className="h-7 w-7 text-muted-foreground" />
                    </div>
                    <h3 className="text-base font-semibold text-foreground mb-1">No History Yet</h3>
                    <p className="text-sm text-muted-foreground max-w-sm leading-relaxed">
                      Generated content will appear here. Head to the Content Studio to create your first piece.
                    </p>
                    <Button variant="outline" className="mt-4 gap-2" onClick={() => setActiveScreen('studio')}>
                      <FiArrowLeft className="h-3.5 w-3.5" />
                      Go to Studio
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredHistory.map(item => {
                      const isExpanded = expandedHistoryId === item.id
                      return (
                        <Card key={item.id} className="backdrop-blur-[16px] bg-white/75 border border-white/[0.18] shadow-md overflow-hidden">
                          <button
                            onClick={() => setExpandedHistoryId(isExpanded ? null : item.id)}
                            className="w-full text-left p-4 hover:bg-muted/30 transition-colors"
                          >
                            <div className="flex items-center justify-between gap-4">
                              <div className="flex items-center gap-3 min-w-0">
                                <Badge variant="secondary" className="gap-1 text-xs flex-shrink-0">
                                  <ContentTypeIcon type={item.contentType} />
                                  {item.contentType}
                                </Badge>
                                <div className="min-w-0">
                                  <p className="text-sm font-medium text-foreground truncate">{item.topic}</p>
                                  <p className="text-[11px] text-muted-foreground">
                                    {new Date(item.timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-2 flex-shrink-0">
                                {item.result?.seo_analysis?.seo_score && (
                                  <Badge className="text-xs bg-primary/10 text-primary border-primary/20">SEO: {item.result.seo_analysis.seo_score}</Badge>
                                )}
                                {isExpanded ? <FiChevronDown className="h-4 w-4 text-muted-foreground" /> : <FiChevronRight className="h-4 w-4 text-muted-foreground" />}
                              </div>
                            </div>
                            {/* Preview snippet */}
                            {!isExpanded && item.result?.generated_copy?.headline && (
                              <p className="text-xs text-muted-foreground mt-2 truncate">{item.result.generated_copy.headline}</p>
                            )}
                          </button>

                          {isExpanded && item.result && (
                            <div className="border-t border-border p-4 space-y-4">
                              {/* Expanded content */}
                              {item.result.generated_copy?.headline && (
                                <div>
                                  <Label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Headline</Label>
                                  <p className="text-sm font-semibold text-foreground mt-1">{item.result.generated_copy.headline}</p>
                                </div>
                              )}
                              {item.result.generated_copy?.subject_line && (
                                <div>
                                  <Label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Subject Line</Label>
                                  <p className="text-sm text-foreground mt-1">{item.result.generated_copy.subject_line}</p>
                                </div>
                              )}
                              {item.result.generated_copy?.body && (
                                <div>
                                  <Label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Body</Label>
                                  <div className="mt-1 p-3 rounded-[0.875rem] bg-background/60 border border-border text-foreground">
                                    {renderMarkdown(item.result.generated_copy.body)}
                                  </div>
                                </div>
                              )}
                              {item.result.generated_copy?.cta && (
                                <div>
                                  <Label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">CTA</Label>
                                  <p className="text-sm font-medium text-primary mt-1">{item.result.generated_copy.cta}</p>
                                </div>
                              )}

                              {/* Keywords */}
                              {Array.isArray(item.result.seo_analysis?.primary_keywords) && item.result.seo_analysis.primary_keywords.length > 0 && (
                                <div>
                                  <Label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Keywords</Label>
                                  <div className="flex flex-wrap gap-1 mt-1">
                                    {item.result.seo_analysis.primary_keywords.map((kw, idx) => (
                                      <Badge key={idx} variant="secondary" className="text-xs">{kw}</Badge>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {/* Meta */}
                              {item.result.metadata?.meta_description && (
                                <div>
                                  <Label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Meta Description</Label>
                                  <p className="text-xs text-muted-foreground mt-1">{item.result.metadata.meta_description}</p>
                                </div>
                              )}

                              {/* Actions */}
                              <div className="flex gap-2 pt-2">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="text-xs gap-1.5"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    const fullText = [
                                      item.result?.generated_copy?.headline,
                                      item.result?.generated_copy?.subject_line,
                                      item.result?.generated_copy?.body,
                                      item.result?.generated_copy?.cta
                                    ].filter(Boolean).join('\n\n')
                                    copyToClipboard(fullText)
                                  }}
                                >
                                  <FiCopy className="h-3 w-3" />
                                  Copy All
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="text-xs gap-1.5"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    handleReopenInStudio(item)
                                  }}
                                >
                                  <FiEdit className="h-3 w-3" />
                                  Edit in Studio
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="text-xs gap-1.5 text-destructive hover:text-destructive"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    handleDeleteHistory(item.id)
                                  }}
                                >
                                  <FiTrash2 className="h-3 w-3" />
                                  Delete
                                </Button>
                              </div>
                            </div>
                          )}
                        </Card>
                      )
                    })}
                  </div>
                )}
              </div>
            )}

            {/* === SETTINGS === */}
            {activeScreen === 'settings' && (
              <div className="p-6 max-w-2xl space-y-4">
                {/* Brand Defaults */}
                <Card className="backdrop-blur-[16px] bg-white/75 border border-white/[0.18] shadow-md">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base font-semibold tracking-tight flex items-center gap-2">
                      <FiLayout className="h-4 w-4 text-primary" />
                      Brand Defaults
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium">Default Tone</Label>
                      <Select
                        value={brandSettings.defaultTone}
                        onValueChange={(v) => setBrandSettings(prev => ({ ...prev, defaultTone: v }))}
                      >
                        <SelectTrigger className="bg-background/50">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {toneOptions.map(t => (
                            <SelectItem key={t} value={t}>{t}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium">Brand Voice Notes</Label>
                      <Textarea
                        placeholder="Describe your brand voice, e.g., 'Authoritative yet approachable. Avoid jargon. Use data to support claims.'"
                        value={brandSettings.brandVoice}
                        onChange={(e) => setBrandSettings(prev => ({ ...prev, brandVoice: e.target.value }))}
                        rows={4}
                        className="bg-background/50 resize-none"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium">Common Keywords</Label>
                      <KeywordTagInput
                        keywords={brandSettings.commonKeywords}
                        setKeywords={(kws) => setBrandSettings(prev => ({ ...prev, commonKeywords: kws }))}
                      />
                      <p className="text-[11px] text-muted-foreground">These will be included in every content generation.</p>
                    </div>
                  </CardContent>
                </Card>

                {/* Generation Preferences */}
                <Card className="backdrop-blur-[16px] bg-white/75 border border-white/[0.18] shadow-md">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base font-semibold tracking-tight flex items-center gap-2">
                      <FiSettings className="h-4 w-4 text-primary" />
                      Generation Preferences
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium">Default Content Length</Label>
                      <Select
                        value={brandSettings.contentLength}
                        onValueChange={(v) => setBrandSettings(prev => ({ ...prev, contentLength: v }))}
                      >
                        <SelectTrigger className="bg-background/50">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Short">Short (under 150 words)</SelectItem>
                          <SelectItem value="Medium">Medium (150-300 words)</SelectItem>
                          <SelectItem value="Long">Long (300+ words)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {settingsSaved && (
                      <div className="flex items-center gap-2 p-3 rounded-[0.875rem] bg-green-50 text-green-700 text-xs">
                        <FiCheck className="h-4 w-4" />
                        Settings saved successfully.
                      </div>
                    )}

                    <Button onClick={handleSaveSettings} className="gap-2 font-semibold">
                      <FiCheck className="h-4 w-4" />
                      Save Settings
                    </Button>
                  </CardContent>
                </Card>
              </div>
            )}
          </div>

          {/* Agent Activity Panel (Slide-in) */}
          {showActivityPanel && (
            <div className="w-[320px] flex-shrink-0 border-l border-border bg-white/60 backdrop-blur-[16px]">
              <AgentActivityPanel
                isConnected={agentActivity.isConnected}
                events={agentActivity.events}
                thinkingEvents={agentActivity.thinkingEvents}
                lastThinkingMessage={agentActivity.lastThinkingMessage}
                activeAgentId={agentActivity.activeAgentId}
                activeAgentName={agentActivity.activeAgentName}
                isProcessing={agentActivity.isProcessing}
                className="h-full border-0 rounded-none shadow-none"
              />
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
