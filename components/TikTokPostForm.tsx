'use client'

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type RefObject,
} from 'react'
import {
  AlertCircle,
  BadgeCheck,
  CheckCircle2,
  CircleDashed,
  Eye,
  FileVideo2,
  Hash,
  LoaderCircle,
  Music2,
  RotateCw,
  Send,
  ShieldCheck,
  Sparkles,
  Upload,
  UserRound,
  Video,
  X,
} from 'lucide-react'

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'

type TikTokCreatorInfo = {
  creator_avatar_url: string
  creator_username: string
  creator_nickname: string
  privacy_level_options: string[]
  comment_disabled: boolean
  duet_disabled: boolean
  stitch_disabled: boolean
  max_video_post_duration_sec: number
}

type CreatorInfoStatus = 'loading' | 'success' | 'error'
type ConnectionStatus = 'loading' | 'connected' | 'disconnected'
type Language = 'vi' | 'en'

type CreatorInfoErrorResponse = {
  error: {
    code: string
    message: string
  }
}

type PostInitResponse = {
  publish_id: string
  upload_url: string
}

type PostStatusResponse = {
  status: string
  fail_reason?: string
}

type PostStage = 'ready' | 'uploading' | 'processing' | 'published' | 'error'

const PRIVACY_LABELS: Record<string, string> = {
  PUBLIC_TO_EVERYONE: 'Everyone',
  FOLLOWER_OF_CREATOR: 'Followers',
  MUTUAL_FOLLOW_FRIENDS: 'Friends',
  SELF_ONLY: 'Only me',
}

const POST_STATUSES = [
  { label: 'Ready', icon: CheckCircle2 },
  { label: 'Uploading', icon: Upload },
  { label: 'Processing', icon: LoaderCircle },
  { label: 'Published', icon: BadgeCheck },
  { label: 'Error', icon: AlertCircle },
] as const

const MAX_CAPTION_LENGTH = 2200
const MAX_VIDEO_SIZE_BYTES = 64 * 1024 * 1024
const SUPPORTED_VIDEO_TYPES = new Set([
  'video/mp4',
  'video/quicktime',
  'video/webm',
])
const STATUS_POLL_INTERVAL_MS = 4_000
const STATUS_POLL_TIMEOUT_MS = 2 * 60 * 1_000
const UI_COPY = {
  vi: {
    postToTikTok: 'Đăng lên TikTok', connect: 'Kết nối tài khoản TikTok', switchAccount: 'Đổi tài khoản', disconnect: 'Ngắt kết nối', connected: 'Đã kết nối', notConnected: 'Tài khoản TikTok chưa được kết nối', retry: 'Thử lại', language: 'VI',
  },
  en: {
    postToTikTok: 'Post to TikTok', connect: 'Connect TikTok Account', switchAccount: 'Switch account', disconnect: 'Disconnect', connected: 'Connected', notConnected: 'TikTok account not connected', retry: 'Try again', language: 'EN',
  },
} as const

const VI_TEXT: Record<string, string> = {
  'Post to TikTok': 'Đăng lên TikTok', 'Connected account': 'Tài khoản TikTok đã kết nối', 'Creator Info synced': 'Đã đồng bộ Creator Info', 'Select Video': 'Chọn video', Remove: 'Xóa', Video: 'Video', 'Caption / Hashtags': 'Chú thích / Hashtag', 'Privacy & interactions': 'Quyền riêng tư & tương tác', Privacy: 'Quyền riêng tư', 'Select privacy': 'Chọn quyền riêng tư', 'Allow Comments': 'Cho phép bình luận', 'Allow Duet': 'Cho phép Duet', 'Allow Stitch': 'Cho phép Stitch', 'Commercial Content Disclosure': 'Khai báo nội dung thương mại', 'Disclose commercial content': 'Khai báo nội dung thương mại', 'Post status': 'Trạng thái đăng', Ready: 'Sẵn sàng', Uploading: 'Đang tải lên', Processing: 'Đang xử lý', Published: 'Đã đăng', Error: 'Lỗi', Retry: 'Thử lại', 'Post preview': 'Xem trước bài đăng', 'No video selected': 'Chưa chọn video', 'Selected file': 'Tệp đã chọn', 'Loading TikTok account…': 'Đang tải tài khoản TikTok…', 'TikTok account unavailable': 'Không thể tải tài khoản TikTok', 'Not selected': 'Chưa chọn', Interactions: 'Tương tác', Disclosure: 'Khai báo', Off: 'Tắt', None: 'Không có', Everyone: 'Mọi người', Followers: 'Người theo dõi', Friends: 'Bạn bè', 'Only me': 'Chỉ mình tôi', 'Music Usage Confirmation': 'Xác nhận sử dụng âm nhạc',
}

function usePageLanguage(language: Language) {
  useEffect(() => {
    const textMap: Record<string, string> =
      language === 'vi'
        ? VI_TEXT
        : Object.fromEntries(Object.entries(VI_TEXT).map(([en, vi]) => [vi, en]))
    const translate = () => {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
      const nodes: Text[] = []
      while (walker.nextNode()) nodes.push(walker.currentNode as Text)
      nodes.forEach((node) => {
        const original = node.nodeValue?.trim() || ''
        const translated = original ? textMap[original] : undefined
        if (translated) node.nodeValue = node.nodeValue?.replace(original, translated) ?? translated
      })
    }
    translate()
    const observer = new MutationObserver(translate)
    observer.observe(document.body, { childList: true, subtree: true })
    return () => observer.disconnect()
  }, [language])
}

export function TikTokPostForm() {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const videoValidationRequestRef = useRef(0)
  const statusPollRequestRef = useRef(0)
  const [creatorInfo, setCreatorInfo] = useState<TikTokCreatorInfo | null>(null)
  const [creatorInfoStatus, setCreatorInfoStatus] =
    useState<CreatorInfoStatus>('loading')
  const [creatorInfoError, setCreatorInfoError] = useState('')
  const [maxVideoPostDurationSec, setMaxVideoPostDurationSec] = useState<
    number | null
  >(null)
  const [videoFile, setVideoFile] = useState<File | null>(null)
  const [videoUrl, setVideoUrl] = useState('')
  const [videoDurationSec, setVideoDurationSec] = useState<number | null>(null)
  const [videoDurationError, setVideoDurationError] = useState('')
  const [isReadingVideoDuration, setIsReadingVideoDuration] = useState(false)
  const [caption, setCaption] = useState('')
  const [privacy, setPrivacy] = useState<string>()
  const [allowComments, setAllowComments] = useState(false)
  const [allowDuet, setAllowDuet] = useState(false)
  const [allowStitch, setAllowStitch] = useState(false)
  const [commercialDisclosure, setCommercialDisclosure] = useState(false)
  const [promotesBrand, setPromotesBrand] = useState(false)
  const [promotesOwnBusiness, setPromotesOwnBusiness] = useState(false)
  const [reviewed, setReviewed] = useState(false)
  const [postStage, setPostStage] = useState<PostStage>('ready')
  const [postMessage, setPostMessage] = useState('')
  const [publishId, setPublishId] = useState('')
  const [tiktokProcessingStatus, setTikTokProcessingStatus] = useState('')
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('loading')
  const [language, setLanguage] = useState<Language>('vi')
  const [oauthError, setOauthError] = useState('')

  const copy = UI_COPY[language]
  usePageLanguage(language)

  const loadCreatorInfo = useCallback(async (signal?: AbortSignal) => {
    setCreatorInfoStatus('loading')
    setCreatorInfoError('')
    setCreatorInfo(null)
    setMaxVideoPostDurationSec(null)
    setPrivacy(undefined)
    setAllowComments(false)
    setAllowDuet(false)
    setAllowStitch(false)
    setReviewed(false)
    setPostStage('ready')
    setPostMessage('')
    setPublishId('')
    setTikTokProcessingStatus('')

    try {
      const response = await fetch('/api/tiktok/creator-info', {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
        signal,
      })
      const payload = (await response.json()) as
        | TikTokCreatorInfo
        | CreatorInfoErrorResponse

      if (!response.ok || 'error' in payload) {
        const message =
          'error' in payload
            ? payload.error.message
            : 'Could not load TikTok Creator Info.'
        throw new Error(message)
      }

      setCreatorInfo(payload)
      setMaxVideoPostDurationSec(payload.max_video_post_duration_sec)
      setCreatorInfoStatus('success')
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return

      setCreatorInfoStatus('error')
      setCreatorInfoError(
        error instanceof Error
          ? error.message
          : 'Could not load TikTok Creator Info.',
      )
    }
  }, [])

  const loadConnection = useCallback(async () => {
    setConnectionStatus('loading')
    try {
      const response = await fetch('/api/tiktok/oauth/status', { cache: 'no-store' })
      const payload = (await response.json()) as { connected?: boolean }
      if (response.ok && payload.connected) {
        setConnectionStatus('connected')
        await loadCreatorInfo()
      } else {
        setConnectionStatus('disconnected')
        setCreatorInfoStatus('error')
        setCreatorInfoError('TikTok account is not connected.')
      }
    } catch {
      setConnectionStatus('disconnected')
      setCreatorInfoStatus('error')
      setCreatorInfoError('TikTok account is not connected.')
    }
  }, [loadCreatorInfo])

  useEffect(() => {
    const preferredLanguage = window.localStorage.getItem('tiktok-post-language')
    if (preferredLanguage === 'en' || preferredLanguage === 'vi') setLanguage(preferredLanguage)
    const oauthErrorCode = new URLSearchParams(window.location.search).get('oauth_error')
    if (oauthErrorCode) setOauthError(oauthErrorCode)
    void loadConnection()
  }, [loadConnection])

  const changeLanguage = (nextLanguage: Language) => {
    setLanguage(nextLanguage)
    window.localStorage.setItem('tiktok-post-language', nextLanguage)
  }

  const disconnectTikTok = async () => {
    await fetch('/api/tiktok/oauth/disconnect', { method: 'POST' })
    setCreatorInfo(null)
    setConnectionStatus('disconnected')
    setCreatorInfoStatus('error')
    setCreatorInfoError('TikTok account is not connected.')
  }

  useEffect(() => {
    return () => {
      if (videoUrl) URL.revokeObjectURL(videoUrl)
    }
  }, [videoUrl])

  useEffect(() => {
    return () => {
      videoValidationRequestRef.current += 1
      statusPollRequestRef.current += 1
    }
  }, [])

  const privacyLabel = privacy ? getPrivacyLabel(privacy) : undefined
  const hasCommercialSelection = promotesBrand || promotesOwnBusiness
  const commercialDisclosureIsValid =
    !commercialDisclosure || hasCommercialSelection
  const videoExceedsDurationLimit = Boolean(
    videoDurationSec !== null &&
      maxVideoPostDurationSec !== null &&
      videoDurationSec > maxVideoPostDurationSec,
  )
  const videoValidationError = videoDurationError
    ? videoDurationError
    : videoExceedsDurationLimit &&
        videoDurationSec !== null &&
        maxVideoPostDurationSec !== null
      ? `Video duration (${formatDuration(videoDurationSec)}) exceeds this account's TikTok limit of ${formatDuration(maxVideoPostDurationSec)}.`
      : ''
  const videoUploadValidationError = !videoFile
    ? ''
    : videoFile.size > MAX_VIDEO_SIZE_BYTES
      ? 'Video size exceeds the 64 MiB limit for this upload flow.'
      : !SUPPORTED_VIDEO_TYPES.has(videoFile.type)
        ? 'Unsupported video type. Choose an MP4, MOV, or WebM video file.'
        : ''
  const isPostInFlight =
    postStage === 'uploading' || postStage === 'processing'
  const canPost = Boolean(
    creatorInfoStatus === 'success' &&
      creatorInfo &&
      videoFile &&
      videoDurationSec !== null &&
      !isReadingVideoDuration &&
      !videoValidationError &&
      !videoUploadValidationError &&
      privacy &&
      reviewed &&
      commercialDisclosureIsValid &&
      !isPostInFlight,
  )

  const clearPostFeedback = () => {
    if (isPostInFlight) return

    setPostStage('ready')
    setPostMessage('')
    setPublishId('')
    setTikTokProcessingStatus('')
  }

  const handleVideoChange = async (file: File | undefined) => {
    if (!file) return

    const validationRequest = videoValidationRequestRef.current + 1
    videoValidationRequestRef.current = validationRequest
    setVideoFile(file)
    setVideoUrl(URL.createObjectURL(file))
    setVideoDurationSec(null)
    setVideoDurationError('')
    setIsReadingVideoDuration(true)
    setReviewed(false)
    if (!isPostInFlight) {
      setPostStage('ready')
      setPostMessage('')
      setPublishId('')
      setTikTokProcessingStatus('')
    }

    try {
      const duration = await readVideoDuration(file)
      if (videoValidationRequestRef.current !== validationRequest) return
      setVideoDurationSec(duration)
    } catch {
      if (videoValidationRequestRef.current !== validationRequest) return
      setVideoDurationError(
        'Could not read the selected video duration. Please choose another video file.',
      )
    } finally {
      if (videoValidationRequestRef.current === validationRequest) {
        setIsReadingVideoDuration(false)
      }
    }
  }

  const removeVideo = () => {
    videoValidationRequestRef.current += 1
    setVideoFile(null)
    setVideoUrl('')
    setVideoDurationSec(null)
    setVideoDurationError('')
    setIsReadingVideoDuration(false)
    setReviewed(false)
    if (!isPostInFlight) {
      setPostStage('ready')
      setPostMessage('')
      setPublishId('')
      setTikTokProcessingStatus('')
    }

    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!canPost) return

    const file = videoFile
    const selectedPrivacy = privacy
    if (!file || !selectedPrivacy) return

    const pollRequest = statusPollRequestRef.current + 1
    statusPollRequestRef.current = pollRequest
    setPostStage('uploading')
    setPostMessage('Preparing your TikTok upload.')
    setPublishId('')
    setTikTokProcessingStatus('')

    try {
      const initResponse = await fetch('/api/tiktok/post/init', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          title: caption,
          privacy_level: selectedPrivacy,
          disable_comment: !allowComments,
          disable_duet: !allowDuet,
          disable_stitch: !allowStitch,
          video_size: file.size,
          content_type: file.type,
          commercial_content_disclosure: {
            brand_content_toggle: commercialDisclosure && promotesBrand,
            brand_organic_toggle: commercialDisclosure && promotesOwnBusiness,
          },
          is_aigc: false,
        }),
      })
      const initPayload = (await initResponse.json()) as
        | PostInitResponse
        | CreatorInfoErrorResponse

      if (
        !initResponse.ok ||
        'error' in initPayload ||
        !('publish_id' in initPayload) ||
        !('upload_url' in initPayload)
      ) {
        throw new Error(getApiErrorMessage(initPayload, 'TikTok could not initialize this post.'))
      }

      setPublishId(initPayload.publish_id)
      setPostMessage('Uploading your video directly to TikTok.')

      let uploadResponse: Response
      try {
        uploadResponse = await fetch(initPayload.upload_url, {
          method: 'PUT',
          headers: {
            'Content-Type': file.type,
            'Content-Range': `bytes 0-${file.size - 1}/${file.size}`,
          },
          body: file,
        })
      } catch (error) {
        if (error instanceof TypeError) {
          throw new Error(
            'The browser could not upload directly to TikTok. This can happen when TikTok does not allow this origin through CORS, or when the network blocks the upload.',
          )
        }
        throw error
      }

      if (!uploadResponse.ok) {
        throw new Error(
          `TikTok upload failed with HTTP ${uploadResponse.status}. Please try again.`,
        )
      }

      setPostStage('processing')
      setPostMessage('TikTok received the video and is processing your post.')

      const deadline = Date.now() + STATUS_POLL_TIMEOUT_MS
      while (statusPollRequestRef.current === pollRequest && Date.now() < deadline) {
        await wait(STATUS_POLL_INTERVAL_MS)
        if (statusPollRequestRef.current !== pollRequest) return

        const statusResponse = await fetch('/api/tiktok/post/status', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ publish_id: initPayload.publish_id }),
        })
        const statusPayload = (await statusResponse.json()) as
          | PostStatusResponse
          | CreatorInfoErrorResponse

        if (
          !statusResponse.ok ||
          'error' in statusPayload ||
          !('status' in statusPayload)
        ) {
          throw new Error(
            getApiErrorMessage(statusPayload, 'TikTok could not check the post status.'),
          )
        }

        setTikTokProcessingStatus(statusPayload.status)
        if (statusPayload.status === 'PUBLISH_COMPLETE') {
          setPostStage('published')
          setPostMessage('Your video was published to TikTok.')
          return
        }

        if (statusPayload.status === 'FAILED') {
          setPostStage('error')
          setPostMessage(
            statusPayload.fail_reason
              ? `TikTok could not publish this post: ${statusPayload.fail_reason}.`
              : 'TikTok could not publish this post.',
          )
          return
        }
      }

      if (statusPollRequestRef.current === pollRequest) {
        setPostStage('error')
        setPostMessage(
          'TikTok is still processing this post after two minutes. Keep the publish ID below and check TikTok before trying again.',
        )
      }
    } catch (error) {
      if (statusPollRequestRef.current !== pollRequest) return
      setPostStage('error')
      setPostMessage(
        error instanceof Error ? error.message : 'Could not publish this TikTok post.',
      )
    }
  }

  const currentPostStatusIndex =
    postStage === 'uploading'
      ? 1
      : postStage === 'processing'
        ? 2
        : postStage === 'published'
          ? 3
          : postStage === 'error'
            ? 4
            : 0
  const currentPostStatus = POST_STATUSES[currentPostStatusIndex]
  const postStatusDescription =
    postMessage ||
    (postStage === 'ready'
      ? 'Choose your settings, then send the video directly to TikTok.'
      : '')

  const nextRequirement =
    isPostInFlight
      ? postStage === 'uploading'
        ? 'Uploading directly to TikTok. Please keep this page open.'
        : 'TikTok is processing the uploaded video.'
      : creatorInfoStatus === 'loading'
      ? 'Loading the connected TikTok account.'
      : creatorInfoStatus === 'error'
        ? 'Retry the TikTok account connection to continue.'
        : !videoFile
          ? 'Select a video to continue.'
          : isReadingVideoDuration
            ? 'Reading the selected video duration.'
            : videoValidationError
              ? 'Choose a video within the duration limit.'
              : videoUploadValidationError
                ? 'Choose an MP4, MOV, or WebM video no larger than 64 MiB.'
              : !privacy
                ? 'Select privacy to continue.'
                : !commercialDisclosureIsValid
                  ? 'Indicate whether the content promotes your business, a third party, or both.'
                  : !reviewed
                    ? 'Confirm that you reviewed the post settings.'
                    : 'Everything is ready for posting.'

  return (
    <>
      <section className="relative overflow-hidden border-b border-border px-4 pb-10 pt-32 sm:px-6 lg:px-8">
        <div
          className="absolute inset-0 -z-10 opacity-10"
          style={{
            backgroundImage:
              'linear-gradient(rgba(96,165,250,.18) 1px,transparent 1px),linear-gradient(90deg,rgba(96,165,250,.18) 1px,transparent 1px)',
            backgroundSize: '60px 60px',
          }}
        />
        <div className="absolute right-[8%] top-16 -z-10 h-72 w-72 rounded-full bg-primary/15 blur-3xl" />
        <div className="absolute left-[12%] top-28 -z-10 h-48 w-48 rounded-full bg-accent/10 blur-3xl" />

        <div className="mx-auto max-w-7xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/10 px-4 py-2 text-xs font-bold uppercase tracking-[0.2em] text-primary">
            <Music2 size={15} />
            TikTok Direct Post
          </div>

          <div className="absolute right-4 top-6 flex rounded-lg border border-border bg-background/80 p-1 text-xs sm:right-8">
            <button type="button" onClick={() => changeLanguage('vi')} className={`rounded px-2 py-1 ${language === 'vi' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'}`}>VI</button>
            <button type="button" onClick={() => changeLanguage('en')} className={`rounded px-2 py-1 ${language === 'en' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'}`}>EN</button>
          </div>

          <div className="mt-6 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div>
              <h1 className="text-4xl font-bold tracking-tight text-foreground md:text-6xl">
                {copy.postToTikTok}
              </h1>
              <p className="mt-4 max-w-3xl text-base leading-7 text-muted-foreground sm:text-lg">
                Review the connected account, prepare your video and confirm
                every publishing setting before sending the post.
              </p>
            </div>

            <div className="max-w-md rounded-xl border border-cyan-300/20 bg-cyan-300/8 px-4 py-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-cyan-100">
                <ShieldCheck className="h-4 w-4 text-cyan-300" />
                Creator-facing experience
              </div>
              <p className="mt-1.5 text-xs leading-5 text-cyan-100/65">
                Designed for a broad creator audience who connect and authorize
                their own TikTok accounts—not only internal or team-managed
                accounts.
              </p>
            </div>
          </div>
        </div>
      </section>

      <form
        onSubmit={handleSubmit}
        className="px-4 py-10 sm:px-6 lg:px-8 lg:py-14"
      >
        <div className="mx-auto max-w-7xl">
          <AccountCard
            creatorInfo={creatorInfo}
            status={creatorInfoStatus}
            errorMessage={creatorInfoError}
            onRetry={() => void loadCreatorInfo()}
            connectionStatus={connectionStatus}
            onConnect={() => { window.location.href = '/api/tiktok/oauth/start' }}
            onDisconnect={() => void disconnectTikTok()}
            onSwitchAccount={() => { window.location.href = '/api/tiktok/oauth/start' }}
            copy={copy}
          />

          {oauthError && (
            <div className="mt-6 flex items-center justify-between gap-4 rounded-xl border border-red-300/25 bg-red-300/8 p-4 text-sm text-red-100" role="alert">
              <span>{language === 'vi' ? 'Không thể kết nối TikTok. Vui lòng thử lại.' : 'TikTok connection could not be completed. Please try again.'}</span>
              <Button type="button" variant="outline" onClick={() => { window.location.href = '/api/tiktok/oauth/start' }}>{copy.retry}</Button>
            </div>
          )}

          <div className="mt-6 grid items-start gap-6 xl:grid-cols-[minmax(0,1.42fr)_minmax(360px,0.78fr)]">
            <div className="grid gap-6">
              <VideoCard
                fileInputRef={fileInputRef}
                videoFile={videoFile}
                videoUrl={videoUrl}
                videoDurationSec={videoDurationSec}
                maxVideoPostDurationSec={maxVideoPostDurationSec}
                isReadingDuration={isReadingVideoDuration}
                validationError={videoValidationError || videoUploadValidationError}
                onVideoChange={handleVideoChange}
                onRemove={removeVideo}
                disabled={connectionStatus !== 'connected'}
              />

              <Card className="gap-0 overflow-hidden rounded-2xl border-border bg-card/80 py-0 shadow-[0_18px_60px_rgba(0,0,0,0.14)]">
                <SectionHeader
                  icon={Hash}
                  title="Caption / Hashtags"
                  description="Edit the text that will appear with your TikTok post."
                />
                <CardContent className="px-5 pb-5 sm:px-6 sm:pb-6">
                  <Label htmlFor="tiktok-caption" className="sr-only">
                    Caption and hashtags
                  </Label>
                  <Textarea
                    id="tiktok-caption"
                    value={caption}
                    onChange={(event) => {
                      setCaption(event.target.value)
                      setReviewed(false)
                      clearPostFeedback()
                    }}
                    maxLength={MAX_CAPTION_LENGTH}
                    placeholder="Write a caption and add #hashtags..."
                    className="min-h-36 resize-y border-border bg-background/45 px-4 py-3 leading-7"
                  />
                  <div className="mt-2 flex items-center justify-between gap-4 text-xs text-muted-foreground">
                    <span>Hashtags and @mentions are supported.</span>
                    <span className="shrink-0 tabular-nums">
                      {caption.length.toLocaleString('en-US')} /{' '}
                      {MAX_CAPTION_LENGTH.toLocaleString('en-US')}
                    </span>
                  </div>
                </CardContent>
              </Card>

              <Card className="gap-0 overflow-hidden rounded-2xl border-border bg-card/80 py-0 shadow-[0_18px_60px_rgba(0,0,0,0.14)]">
                <SectionHeader
                  icon={Eye}
                  title="Privacy & interactions"
                  description="Choose visibility and how viewers can interact with the post."
                />
                <CardContent className="px-5 pb-5 sm:px-6 sm:pb-6">
                  <div>
                    <Label htmlFor="privacy" className="mb-2.5">
                      Privacy <span className="text-red-300">*</span>
                    </Label>
                    <Select
                      value={privacy}
                      onValueChange={(value) => {
                        setPrivacy(value)
                        setReviewed(false)
                        clearPostFeedback()
                      }}
                      disabled={
                        creatorInfoStatus !== 'success' ||
                        !creatorInfo?.privacy_level_options.length
                      }
                    >
                      <SelectTrigger
                        id="privacy"
                        className="h-11 w-full border-border bg-background/45 px-4"
                      >
                        <SelectValue placeholder="Select privacy" />
                      </SelectTrigger>
                      <SelectContent>
                        {creatorInfo?.privacy_level_options.map((option) => (
                          <SelectItem
                            key={option}
                            value={option}
                            disabled={
                              option === 'SELF_ONLY' &&
                              commercialDisclosure &&
                              promotesBrand
                            }
                          >
                            {getPrivacyLabel(option)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="mt-2 text-xs leading-5 text-muted-foreground">
                      {creatorInfoStatus === 'loading'
                        ? 'Loading privacy options from TikTok.'
                        : creatorInfoStatus === 'error'
                          ? 'Privacy options are unavailable until Creator Info is loaded.'
                          : creatorInfo?.privacy_level_options.length
                            ? 'Options are provided by the connected TikTok account.'
                            : 'TikTok did not return any available privacy options.'}
                    </p>
                  </div>

                  <div className="mt-6 grid gap-3 sm:grid-cols-3">
                    <InteractionToggle
                      id="allow-comments"
                      label="Allow Comments"
                      description="Viewers can comment"
                      checked={allowComments}
                      disabled={
                        creatorInfoStatus !== 'success' ||
                        Boolean(creatorInfo?.comment_disabled)
                      }
                      unavailableMessage={
                        creatorInfo?.comment_disabled
                          ? 'Unavailable according to this TikTok account setting.'
                          : undefined
                      }
                      onCheckedChange={(checked) => {
                        setAllowComments(checked)
                        setReviewed(false)
                        clearPostFeedback()
                      }}
                    />
                    <InteractionToggle
                      id="allow-duet"
                      label="Allow Duet"
                      description="Creators can duet"
                      checked={allowDuet}
                      disabled={
                        creatorInfoStatus !== 'success' ||
                        Boolean(creatorInfo?.duet_disabled)
                      }
                      unavailableMessage={
                        creatorInfo?.duet_disabled
                          ? 'Unavailable according to this TikTok account setting.'
                          : undefined
                      }
                      onCheckedChange={(checked) => {
                        setAllowDuet(checked)
                        setReviewed(false)
                        clearPostFeedback()
                      }}
                    />
                    <InteractionToggle
                      id="allow-stitch"
                      label="Allow Stitch"
                      description="Creators can stitch"
                      checked={allowStitch}
                      disabled={
                        creatorInfoStatus !== 'success' ||
                        Boolean(creatorInfo?.stitch_disabled)
                      }
                      unavailableMessage={
                        creatorInfo?.stitch_disabled
                          ? 'Unavailable according to this TikTok account setting.'
                          : undefined
                      }
                      onCheckedChange={(checked) => {
                        setAllowStitch(checked)
                        setReviewed(false)
                        clearPostFeedback()
                      }}
                    />
                  </div>
                  <p className="mt-3 text-xs leading-5 text-muted-foreground">
                    All interaction permissions are off by default. Each creator
                    must turn on the options they want to allow.
                  </p>
                </CardContent>
              </Card>

              <Card className="gap-0 overflow-hidden rounded-2xl border-border bg-card/80 py-0 shadow-[0_18px_60px_rgba(0,0,0,0.14)]">
                <SectionHeader
                  icon={Sparkles}
                  title="Commercial Content Disclosure"
                  description="Declare any commercial relationship associated with this content."
                />
                <CardContent className="grid gap-3 px-5 pb-5 sm:px-6 sm:pb-6">
                  <div className="flex items-start justify-between gap-4 rounded-xl border border-border bg-background/40 p-4">
                    <div>
                      <Label
                        htmlFor="commercial-disclosure"
                        className="cursor-pointer leading-5 text-foreground"
                      >
                        Disclose commercial content
                      </Label>
                      <p className="mt-1 text-xs leading-5 text-muted-foreground">
                        Turn this on if the content promotes yourself, a brand,
                        product or service.
                      </p>
                    </div>
                    <Switch
                      id="commercial-disclosure"
                      checked={commercialDisclosure}
                      onCheckedChange={(checked) => {
                        setCommercialDisclosure(checked)
                        if (!checked) {
                          setPromotesBrand(false)
                          setPromotesOwnBusiness(false)
                        }
                        setReviewed(false)
                        clearPostFeedback()
                      }}
                      className="mt-0.5"
                    />
                  </div>

                  {commercialDisclosure && (
                    <div className="grid gap-3 rounded-xl border border-primary/20 bg-primary/5 p-3">
                      <p className="px-1 text-xs leading-5 text-muted-foreground">
                        Select at least one option to continue.
                      </p>
                      <DisclosureCheckbox
                        id="promotes-brand"
                        checked={promotesBrand}
                        onCheckedChange={(checked) => {
                          setPromotesBrand(checked)
                          if (checked && privacy === 'SELF_ONLY') {
                            setPrivacy(undefined)
                          }
                          setReviewed(false)
                          clearPostFeedback()
                        }}
                        label="This content promotes a brand, product, or service"
                        description="Use for a paid partnership or another brand or third party."
                      />
                      <DisclosureCheckbox
                        id="promotes-own-business"
                        checked={promotesOwnBusiness}
                        onCheckedChange={(checked) => {
                          setPromotesOwnBusiness(checked)
                          setReviewed(false)
                          clearPostFeedback()
                        }}
                        label="This content promotes my own business"
                        description="Use when the post promotes your own brand or business."
                      />

                      {!hasCommercialSelection ? (
                        <div className="flex items-start gap-2 rounded-lg border border-amber-300/20 bg-amber-300/8 px-3 py-2.5 text-xs leading-5 text-amber-100/80">
                          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                          You need to indicate if your content promotes yourself,
                          a third party, or both.
                        </div>
                      ) : (
                        <div className="flex items-start gap-2 rounded-lg border border-cyan-300/20 bg-cyan-300/8 px-3 py-2.5 text-xs leading-5 text-cyan-100/80">
                          <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" />
                          {promotesBrand
                            ? "Your video will be labeled as 'Paid partnership'."
                            : "Your video will be labeled as 'Promotional content'."}
                        </div>
                      )}

                      {promotesBrand && (
                        <p className="px-1 text-xs leading-5 text-muted-foreground">
                          Branded content cannot use the Only me privacy setting.
                        </p>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            <aside className="grid gap-6 xl:sticky xl:top-24">
              <PostPreview
                creatorInfo={creatorInfo}
                creatorInfoStatus={creatorInfoStatus}
                videoFile={videoFile}
                videoUrl={videoUrl}
                caption={caption}
                privacyLabel={privacyLabel}
                allowComments={allowComments}
                allowDuet={allowDuet}
                allowStitch={allowStitch}
                commercialDisclosure={commercialDisclosure}
                promotesBrand={promotesBrand}
                promotesOwnBusiness={promotesOwnBusiness}
              />

              <Card className="gap-0 overflow-hidden rounded-2xl border-border bg-card/80 py-0 shadow-[0_18px_60px_rgba(0,0,0,0.14)]">
                <SectionHeader
                  icon={CircleDashed}
                  title="Post status"
                  description="Track the TikTok Direct Post workflow."
                />
                <CardContent className="px-5 pb-5 sm:px-6 sm:pb-6">
                  <div
                    className="grid grid-cols-5 gap-1.5"
                    role="status"
                    aria-label={`Current post status: ${currentPostStatus.label}`}
                  >
                    {POST_STATUSES.map((status, index) => {
                      const Icon = status.icon
                      const isCurrent = index === currentPostStatusIndex

                      return (
                        <div key={status.label} className="text-center">
                          <div
                            className={`mx-auto flex h-9 w-9 items-center justify-center rounded-full border ${
                              isCurrent
                                ? 'border-cyan-300/50 bg-cyan-300/15 text-cyan-300 shadow-[0_0_24px_rgba(34,211,238,0.14)]'
                                : 'border-border bg-background/45 text-muted-foreground'
                            }`}
                          >
                            <Icon
                              className={`h-4 w-4 ${isCurrent && status.label === 'Processing' ? 'motion-safe:animate-spin' : ''}`}
                            />
                          </div>
                          <p
                            className={`mt-2 text-[10px] font-semibold leading-4 sm:text-[11px] ${
                              isCurrent ? 'text-cyan-200' : 'text-muted-foreground'
                            }`}
                          >
                            {status.label}
                          </p>
                        </div>
                      )
                    })}
                  </div>

                  <div
                    className={`mt-5 rounded-xl border p-4 ${
                      postStage === 'error'
                        ? 'border-red-300/25 bg-red-300/8'
                        : postStage === 'published'
                          ? 'border-emerald-300/25 bg-emerald-300/8'
                          : 'border-cyan-300/15 bg-cyan-300/6'
                    }`}
                  >
                    <div
                      className={`flex items-center gap-2 text-sm font-semibold ${
                        postStage === 'error'
                          ? 'text-red-100'
                          : postStage === 'published'
                            ? 'text-emerald-100'
                            : 'text-cyan-100'
                      }`}
                    >
                      {postStage === 'error' ? (
                        <AlertCircle className="h-4 w-4 text-red-300" />
                      ) : postStage === 'published' ? (
                        <BadgeCheck className="h-4 w-4 text-emerald-300" />
                      ) : postStage === 'processing' ? (
                        <LoaderCircle className="h-4 w-4 animate-spin text-cyan-300" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4 text-cyan-300" />
                      )}
                      {currentPostStatus.label}
                    </div>
                    <p className="mt-1.5 text-xs leading-5 text-muted-foreground">
                      {postStatusDescription}
                    </p>
                    {tiktokProcessingStatus && postStage === 'processing' && (
                      <p className="mt-2 text-xs font-semibold text-cyan-200">
                        TikTok status: {tiktokProcessingStatus}
                      </p>
                    )}
                    {publishId && (
                      <p className="mt-2 break-all text-xs text-muted-foreground">
                        Publish ID: <span className="font-mono">{publishId}</span>
                      </p>
                    )}
                  </div>
                </CardContent>
              </Card>

              <Card className="gap-0 overflow-hidden rounded-2xl border-primary/35 bg-gradient-to-br from-card to-secondary/70 py-0 shadow-[0_20px_70px_rgba(30,110,255,0.11)]">
                <CardContent className="px-5 py-5 sm:px-6 sm:py-6">
                  <TikTokDeclaration includesBrandedContent={promotesBrand} />

                  <div className="flex items-start gap-3 rounded-xl border border-border bg-background/40 p-4">
                    <Checkbox
                      id="review-post"
                      checked={reviewed}
                      onCheckedChange={(checked) => {
                        setReviewed(checked === true)
                        clearPostFeedback()
                      }}
                      className="mt-0.5"
                    />
                    <Label
                      htmlFor="review-post"
                      className="cursor-pointer text-sm leading-6 text-foreground"
                    >
                      I have reviewed the video, caption, privacy and posting
                      settings.
                    </Label>
                  </div>

                  <Button
                    type="submit"
                    size="lg"
                    disabled={!canPost}
                    className="mt-4 h-12 w-full bg-primary text-base font-bold shadow-[0_12px_32px_rgba(37,99,235,0.22)] hover:bg-primary/90"
                  >
                    {isPostInFlight ? (
                      <LoaderCircle className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                    {isPostInFlight ? 'Posting to TikTok…' : 'Post to TikTok'}
                  </Button>

                  <p
                    className={`mt-3 text-center text-xs leading-5 ${
                      canPost ? 'text-cyan-200' : 'text-muted-foreground'
                    }`}
                  >
                    {nextRequirement}
                  </p>

                </CardContent>
              </Card>
            </aside>
          </div>
        </div>
      </form>
    </>
  )
}

function AccountCard({
  creatorInfo,
  status,
  errorMessage,
  onRetry,
  connectionStatus,
  onConnect,
  onDisconnect,
  onSwitchAccount,
  copy,
}: {
  creatorInfo: TikTokCreatorInfo | null
  status: CreatorInfoStatus
  errorMessage: string
  onRetry: () => void
  connectionStatus: ConnectionStatus
  onConnect: () => void
  onDisconnect: () => void
  onSwitchAccount: () => void
  copy: (typeof UI_COPY)[Language]
}) {
  return (
    <Card className="gap-0 overflow-hidden rounded-2xl border-border bg-card/80 py-0 shadow-[0_18px_60px_rgba(0,0,0,0.14)]">
      <CardContent className="px-5 py-5 sm:px-6">
        {connectionStatus === 'disconnected' && (
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4"><div className="flex h-16 w-16 items-center justify-center rounded-full border border-amber-300/25 bg-amber-300/10 text-amber-300"><UserRound className="h-6 w-6" /></div><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">TikTok</p><p className="mt-1 text-lg font-bold text-foreground">{copy.notConnected}</p><p className="mt-1 text-sm text-muted-foreground">{copy.connect} để chọn video và đăng bài.</p></div></div>
            <Button type="button" onClick={onConnect}><Music2 className="h-4 w-4" />{copy.connect}</Button>
          </div>
        )}
        {connectionStatus === 'loading' && (
          <div
            className="flex items-center gap-4"
            role="status"
            aria-label="Loading TikTok Creator Info"
          >
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border border-primary/25 bg-primary/10 text-primary">
              <LoaderCircle className="h-6 w-6 motion-safe:animate-spin" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">
                Connected account
              </p>
              <p className="mt-1 text-lg font-bold text-foreground">
                Loading TikTok account…
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Requesting the latest Creator Info securely from the server.
              </p>
            </div>
          </div>
        )}

        {connectionStatus === 'connected' && status === 'error' && (
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-start gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border border-red-300/25 bg-red-300/10 text-red-300">
                <AlertCircle className="h-6 w-6" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-red-300/80">
                  Creator Info error
                </p>
                <p className="mt-1 text-lg font-bold text-foreground">
                  Could not load the TikTok account
                </p>
                <p className="mt-1 break-words text-sm leading-6 text-muted-foreground">
                  {errorMessage}
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={onRetry}
              className="shrink-0 border-border bg-background/45"
            >
              <RotateCw className="h-4 w-4" />
              {copy.retry}
            </Button>
          </div>
        )}

        {connectionStatus === 'connected' && status === 'success' && creatorInfo && (
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-4">
              <Avatar className="h-16 w-16 border border-cyan-300/30 bg-gradient-to-br from-primary/30 to-accent/25 shadow-[0_0_30px_rgba(34,211,238,0.11)]">
                <AvatarImage
                  src={creatorInfo.creator_avatar_url}
                  alt={`${creatorInfo.creator_nickname} TikTok avatar`}
                  className="object-cover"
                />
                <AvatarFallback className="bg-transparent text-base font-black text-cyan-100">
                  {getInitials(creatorInfo.creator_nickname)}
                </AvatarFallback>
              </Avatar>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">
                    Connected account
                  </p>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/20 bg-emerald-300/10 px-2 py-1 text-[10px] font-bold text-emerald-200">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
                    Connected
                  </span>
                </div>
                <p className="mt-1 truncate text-lg font-bold text-foreground">
                  {creatorInfo.creator_nickname}
                </p>
                <p className="truncate text-sm text-muted-foreground">
                  {formatUsername(creatorInfo.creator_username)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-border bg-background/40 px-3 py-2 text-xs text-muted-foreground">
              <UserRound className="h-4 w-4 text-primary" />
              Creator Info synced · video limit{' '}
              {formatDuration(creatorInfo.max_video_post_duration_sec)}
            </div>
            <div className="flex gap-2"><Button type="button" size="sm" variant="outline" onClick={onSwitchAccount}>{copy.switchAccount}</Button><Button type="button" size="sm" variant="outline" onClick={onDisconnect}>{copy.disconnect}</Button></div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function VideoCard({
  fileInputRef,
  videoFile,
  videoUrl,
  videoDurationSec,
  maxVideoPostDurationSec,
  isReadingDuration,
  validationError,
  onVideoChange,
  onRemove,
  disabled,
}: {
  fileInputRef: RefObject<HTMLInputElement | null>
  videoFile: File | null
  videoUrl: string
  videoDurationSec: number | null
  maxVideoPostDurationSec: number | null
  isReadingDuration: boolean
  validationError: string
  onVideoChange: (file: File | undefined) => Promise<void>
  onRemove: () => void
  disabled: boolean
}) {
  return (
    <Card className="gap-0 overflow-hidden rounded-2xl border-border bg-card/80 py-0 shadow-[0_18px_60px_rgba(0,0,0,0.14)]">
      <SectionHeader
        icon={Video}
        title="Video"
        description="Choose the video you want to publish."
        required
      />
      <CardContent className="px-5 pb-5 sm:px-6 sm:pb-6">
        <input
          ref={fileInputRef}
          type="file"
          accept="video/*"
          disabled={disabled}
          className="sr-only"
          aria-label="Select video file"
          onChange={(event) => {
            void onVideoChange(event.target.files?.[0])
          }}
        />

        <div className="overflow-hidden rounded-2xl border border-dashed border-primary/35 bg-background/45">
          {videoUrl ? (
            <div className="aspect-video bg-black">
              <video
                src={videoUrl}
                controls
                playsInline
                preload="metadata"
                className="h-full w-full object-contain"
                aria-label="Selected video preview"
              />
            </div>
          ) : (
            <div className="flex min-h-64 flex-col items-center justify-center px-6 py-10 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-primary/25 bg-primary/10 text-primary">
                <FileVideo2 className="h-7 w-7" />
              </div>
              <p className="mt-4 font-semibold text-foreground">
                No video selected
              </p>
              <p className="mt-1 max-w-sm text-sm leading-6 text-muted-foreground">
                Select a video from your device to display its filename and
                preview it before posting.
              </p>
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              Selected file
            </p>
            <p className="mt-1 truncate text-sm font-semibold text-foreground">
              {videoFile?.name ?? 'No file selected'}
            </p>
            {videoFile && (
              <div className="mt-0.5 flex flex-wrap gap-x-2 gap-y-1 text-xs text-muted-foreground">
                <span>{formatFileSize(videoFile.size)}</span>
                {isReadingDuration ? (
                  <span className="inline-flex items-center gap-1">
                    <LoaderCircle className="h-3 w-3 motion-safe:animate-spin" />
                    Reading duration…
                  </span>
                ) : videoDurationSec !== null ? (
                  <span>· Duration {formatDuration(videoDurationSec)}</span>
                ) : null}
                {maxVideoPostDurationSec !== null && (
                  <span>
                    · TikTok limit {formatDuration(maxVideoPostDurationSec)}
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="flex gap-2">
            {videoFile && (
              <Button
                type="button"
                variant="outline"
                onClick={onRemove}
                className="border-border bg-background/45"
              >
                <X className="h-4 w-4" />
                Remove
              </Button>
            )}
            <Button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={disabled}
              className="bg-primary hover:bg-primary/90"
            >
              <Upload className="h-4 w-4" />
              Select Video
            </Button>
          </div>
        </div>

        {validationError && (
          <div
            className="mt-4 flex items-start gap-3 rounded-xl border border-red-300/25 bg-red-300/8 p-4 text-sm leading-6 text-red-100/85"
            role="alert"
          >
            <AlertCircle className="mt-1 h-4 w-4 shrink-0 text-red-300" />
            <p>{validationError}</p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function PostPreview({
  creatorInfo,
  creatorInfoStatus,
  videoFile,
  videoUrl,
  caption,
  privacyLabel,
  allowComments,
  allowDuet,
  allowStitch,
  commercialDisclosure,
  promotesBrand,
  promotesOwnBusiness,
}: {
  creatorInfo: TikTokCreatorInfo | null
  creatorInfoStatus: CreatorInfoStatus
  videoFile: File | null
  videoUrl: string
  caption: string
  privacyLabel: string | undefined
  allowComments: boolean
  allowDuet: boolean
  allowStitch: boolean
  commercialDisclosure: boolean
  promotesBrand: boolean
  promotesOwnBusiness: boolean
}) {
  return (
    <Card className="gap-0 overflow-hidden rounded-2xl border-border bg-card/80 py-0 shadow-[0_18px_60px_rgba(0,0,0,0.14)]">
      <SectionHeader
        icon={Eye}
        title="Post preview"
        description="Review the information that will be prepared for TikTok."
      />
      <CardContent className="px-5 pb-5 sm:px-6 sm:pb-6">
        <div className="overflow-hidden rounded-[1.7rem] border border-white/10 bg-[#05070c] shadow-[0_24px_70px_rgba(0,0,0,0.25)]">
          <div className="flex items-center gap-3 border-b border-white/8 px-4 py-3">
            <Avatar className="h-9 w-9 border border-white/10 bg-gradient-to-br from-primary/40 to-accent/30">
              {creatorInfo && (
                <AvatarImage
                  src={creatorInfo.creator_avatar_url}
                  alt={`${creatorInfo.creator_nickname} TikTok avatar`}
                  className="object-cover"
                />
              )}
              <AvatarFallback className="bg-transparent text-[10px] font-black text-white">
                {creatorInfoStatus === 'loading' ? (
                  <LoaderCircle className="h-4 w-4 motion-safe:animate-spin" />
                ) : creatorInfo ? (
                  getInitials(creatorInfo.creator_nickname)
                ) : (
                  <AlertCircle className="h-4 w-4 text-red-300" />
                )}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-white">
                {creatorInfo?.creator_nickname ??
                  (creatorInfoStatus === 'loading'
                    ? 'Loading TikTok account…'
                    : 'TikTok account unavailable')}
              </p>
              <p className="truncate text-[11px] text-white/50">
                {creatorInfo
                  ? formatUsername(creatorInfo.creator_username)
                  : 'Creator Info required'}
              </p>
            </div>
            <Music2 className="h-4 w-4 text-cyan-300" />
          </div>

          <div className="relative aspect-[9/12] bg-[#0a1020]">
            {videoUrl ? (
              <video
                src={videoUrl}
                muted
                playsInline
                preload="metadata"
                className="h-full w-full object-contain"
                aria-label="TikTok post video preview"
              />
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-white/50">
                  <Video className="h-7 w-7" />
                </div>
                <p className="mt-3 text-sm font-semibold text-white/70">
                  Video preview
                </p>
                <p className="mt-1 text-xs leading-5 text-white/40">
                  Your selected video will appear here.
                </p>
              </div>
            )}
          </div>

          <div className="border-t border-white/8 px-4 py-4">
            <p className="line-clamp-3 min-h-10 whitespace-pre-wrap text-sm leading-5 text-white/85">
              {caption || 'Your caption and #hashtags will appear here.'}
            </p>
            <p className="mt-2 truncate text-[11px] text-white/40">
              {videoFile?.name ?? 'No video selected'}
            </p>
          </div>
        </div>

        <div className="mt-4 grid gap-2 text-xs">
          <PreviewRow
            label="Privacy"
            value={privacyLabel ?? 'Not selected'}
            emphasized={!privacyLabel}
          />
          <PreviewRow
            label="Interactions"
            value={[
              allowComments && 'Comments',
              allowDuet && 'Duet',
              allowStitch && 'Stitch',
            ]
              .filter(Boolean)
              .join(' · ') || 'None'}
          />
          <PreviewRow
            label="Disclosure"
            value={
              commercialDisclosure
                ? [
                    promotesBrand && 'Brand / service',
                    promotesOwnBusiness && 'Own business',
                  ]
                    .filter(Boolean)
                    .join(' · ') || 'Selection required'
                : 'Off'
            }
            emphasized={
              commercialDisclosure && !promotesBrand && !promotesOwnBusiness
            }
          />
        </div>
      </CardContent>
    </Card>
  )
}

function SectionHeader({
  icon: Icon,
  title,
  description,
  required = false,
}: {
  icon: typeof Video
  title: string
  description: string
  required?: boolean
}) {
  return (
    <CardHeader className="grid-cols-[auto_minmax(0,1fr)] gap-x-3 border-b border-border px-5 py-5 sm:px-6">
      <div className="row-span-2 flex h-10 w-10 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary">
        <Icon className="h-5 w-5" />
      </div>
      <CardTitle className="flex items-center gap-1.5 text-base text-foreground sm:text-lg">
        {title}
        {required && <span className="text-red-300">*</span>}
      </CardTitle>
      <CardDescription className="leading-5">{description}</CardDescription>
    </CardHeader>
  )
}

function InteractionToggle({
  id,
  label,
  description,
  checked,
  disabled = false,
  unavailableMessage,
  onCheckedChange,
}: {
  id: string
  label: string
  description: string
  checked: boolean
  disabled?: boolean
  unavailableMessage?: string
  onCheckedChange: (checked: boolean) => void
}) {
  return (
    <div
      className={`flex items-start justify-between gap-3 rounded-xl border border-border bg-background/40 p-4 sm:block ${
        disabled ? 'opacity-65' : ''
      }`}
    >
      <div>
        <Label
          htmlFor={id}
          className={`${disabled ? 'cursor-not-allowed' : 'cursor-pointer'} leading-5`}
        >
          {label}
        </Label>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">
          {description}
        </p>
        {unavailableMessage && (
          <p className="mt-1.5 text-xs leading-5 text-amber-200/80">
            {unavailableMessage}
          </p>
        )}
      </div>
      <Switch
        id={id}
        checked={checked}
        disabled={disabled}
        onCheckedChange={onCheckedChange}
        className="mt-0.5 sm:mt-3"
      />
    </div>
  )
}

function DisclosureCheckbox({
  id,
  checked,
  onCheckedChange,
  label,
  description,
}: {
  id: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  label: string
  description: string
}) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-border bg-background/40 p-4">
      <Checkbox
        id={id}
        checked={checked}
        onCheckedChange={(value) => onCheckedChange(value === true)}
        className="mt-0.5"
      />
      <div>
        <Label htmlFor={id} className="cursor-pointer leading-5 text-foreground">
          {label}
        </Label>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">
          {description}
        </p>
      </div>
    </div>
  )
}

function TikTokDeclaration({
  includesBrandedContent,
}: {
  includesBrandedContent: boolean
}) {
  return (
    <div className="mb-4 rounded-xl border border-cyan-300/20 bg-cyan-300/7 p-4">
      <div className="flex items-start gap-3">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" />
        <div>
          <p className="text-sm leading-6 text-foreground/90">
            By posting, you agree to TikTok&apos;s{' '}
            {includesBrandedContent && (
              <>
                <a
                  href="https://www.tiktok.com/legal/page/global/bc-policy/en"
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-cyan-300 underline decoration-cyan-300/40 underline-offset-4 transition hover:text-cyan-200"
                >
                  Branded Content Policy
                </a>{' '}
                and{' '}
              </>
            )}
            <a
              href="https://www.tiktok.com/legal/page/global/music-usage-confirmation/en"
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-cyan-300 underline decoration-cyan-300/40 underline-offset-4 transition hover:text-cyan-200"
            >
              Music Usage Confirmation
            </a>
            .
          </p>
          <p className="mt-1.5 text-xs leading-5 text-muted-foreground">
            Publishing may take a few minutes to process before the post appears
            on the creator&apos;s profile.
          </p>
        </div>
      </div>
    </div>
  )
}

function PreviewRow({
  label,
  value,
  emphasized = false,
}: {
  label: string
  value: string
  emphasized?: boolean
}) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-lg border border-border/70 bg-background/35 px-3 py-2.5">
      <span className="text-muted-foreground">{label}</span>
      <span
        className={`text-right font-semibold ${
          emphasized ? 'text-amber-200' : 'text-foreground/85'
        }`}
      >
        {value}
      </span>
    </div>
  )
}

function formatFileSize(bytes: number) {
  if (bytes === 0) return '0 B'

  const units = ['B', 'KB', 'MB', 'GB']
  const index = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1,
  )
  const value = bytes / 1024 ** index

  return `${value.toFixed(index === 0 ? 0 : 1)} ${units[index]}`
}

function getPrivacyLabel(value: string) {
  return (
    PRIVACY_LABELS[value] ||
    value
      .toLocaleLowerCase('en-US')
      .split('_')
      .map((part) => part.charAt(0).toLocaleUpperCase('en-US') + part.slice(1))
      .join(' ')
  )
}

function formatUsername(username: string) {
  return username.startsWith('@') ? username : `@${username}`
}

function getInitials(name: string) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join('')
    .toLocaleUpperCase('en-US')

  return initials || 'TT'
}

function formatDuration(durationSec: number) {
  const roundedSeconds = Math.max(0, Math.ceil(durationSec))
  const minutes = Math.floor(roundedSeconds / 60)
  const seconds = roundedSeconds % 60

  return `${minutes}:${seconds.toString().padStart(2, '0')}`
}

function getApiErrorMessage(payload: unknown, fallback: string) {
  if (
    typeof payload === 'object' &&
    payload !== null &&
    'error' in payload &&
    typeof payload.error === 'object' &&
    payload.error !== null &&
    'message' in payload.error &&
    typeof payload.error.message === 'string'
  ) {
    return payload.error.message
  }

  return fallback
}

function wait(durationMs: number) {
  return new Promise<void>((resolve) => {
    window.setTimeout(resolve, durationMs)
  })
}

function readVideoDuration(file: File) {
  return new Promise<number>((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file)
    const video = document.createElement('video')

    const cleanup = () => {
      video.onloadedmetadata = null
      video.onerror = null
      video.removeAttribute('src')
      video.load()
      URL.revokeObjectURL(objectUrl)
    }

    video.preload = 'metadata'
    video.onloadedmetadata = () => {
      const duration = video.duration
      cleanup()

      if (Number.isFinite(duration) && duration > 0) {
        resolve(duration)
      } else {
        reject(new Error('Invalid video duration'))
      }
    }
    video.onerror = () => {
      cleanup()
      reject(new Error('Video metadata could not be loaded'))
    }
    video.src = objectUrl
  })
}
