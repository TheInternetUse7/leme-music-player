import { useState, useRef, useEffect } from 'react'
import { 
  Play, 
  Pause, 
  SkipBack, 
  SkipForward, 
  Volume2, 
  VolumeX,
  Upload,
  ListMusic,
  Shuffle,
  Repeat,
  Trash2
} from 'lucide-react'

interface Track {
  id: string
  file: File
  title: string
  duration: number
  url: string
}

function App() {
  const [tracks, setTracks] = useState<Track[]>([])
  const [currentTrackIndex, setCurrentTrackIndex] = useState<number | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolume] = useState(1)
  const [isMuted, setIsMuted] = useState(false)
  const [isShuffle, setIsShuffle] = useState(false)
  const [repeatMode, setRepeatMode] = useState<'none' | 'one' | 'all'>('none')
  const [theme, setTheme] = useState<string>('dark')
  
  const audioRef = useRef<HTMLAudioElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const createdUrlsRef = useRef<Set<string>>(new Set())
  const previousTrackUrlRef = useRef<string | null>(null)

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  const themes = ['dark', 'light', 'cupcake', 'cyberpunk', 'synthwave', 'retro', 'valentine', 'aqua']

  const handleFileSelect = async (files: FileList | null) => {
    if (!files) return

    const audioFiles = Array.from(files).filter(file => 
      file.type.startsWith('audio/')
    )

    const newTracks: Track[] = await Promise.all(
      audioFiles.map(async (file) => {
        const url = URL.createObjectURL(file)
        const audio = new Audio(url)
        
        return new Promise<Track>((resolve, reject) => {
          const cleanup = () => {
            audio.removeEventListener('loadedmetadata', onMetadata)
            audio.removeEventListener('error', onError)
            audio.src = '' // Release the audio element's reference to the blob
            audio.load() // Force cleanup
          }

          const onMetadata = () => {
            const track = {
              id: Math.random().toString(36).substr(2, 9),
              file,
              title: file.name.replace(/\.[^/.]+$/, ''),
              duration: audio.duration,
              url
            }
            // Register the URL for cleanup on unmount
            createdUrlsRef.current.add(url)
            cleanup()
            resolve(track)
          }

          const onError = () => {
            cleanup()
            // Don't register failed URLs, just clean them up immediately
            URL.revokeObjectURL(url)
            reject(new Error(`Failed to load metadata for ${file.name}`))
          }

          audio.addEventListener('loadedmetadata', onMetadata)
          audio.addEventListener('error', onError)
        })
      })
    )

    setTracks([...tracks, ...newTracks])
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    handleFileSelect(e.dataTransfer.files)
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
  }

  const playTrack = (index: number) => {
    setCurrentTrackIndex(index)
    setIsPlaying(true)
  }

  const togglePlayPause = () => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause()
      } else {
        audioRef.current.play()
      }
      setIsPlaying(!isPlaying)
    }
  }

  const playNext = () => {
    if (currentTrackIndex === null) return
    
    if (isShuffle) {
      const randomIndex = Math.floor(Math.random() * tracks.length)
      playTrack(randomIndex)
    } else if (currentTrackIndex < tracks.length - 1) {
      playTrack(currentTrackIndex + 1)
    } else if (repeatMode === 'all') {
      playTrack(0)
    }
  }

  const playPrevious = () => {
    if (currentTrackIndex === null) return
    
    if (currentTrackIndex > 0) {
      playTrack(currentTrackIndex - 1)
    } else if (repeatMode === 'all') {
      playTrack(tracks.length - 1)
    }
  }

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      setCurrentTime(audioRef.current.currentTime)
    }
  }

  const handleLoadedMetadata = () => {
    if (audioRef.current) {
      setDuration(audioRef.current.duration)
    }
  }

  const handleEnded = () => {
    if (repeatMode === 'one') {
      audioRef.current?.play()
    } else {
      playNext()
    }
  }

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = parseFloat(e.target.value)
    setCurrentTime(time)
    if (audioRef.current) {
      audioRef.current.currentTime = time
    }
  }

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const vol = parseFloat(e.target.value)
    setVolume(vol)
    if (audioRef.current) {
      audioRef.current.volume = vol
    }
    setIsMuted(vol === 0)
  }

  const toggleMute = () => {
    if (audioRef.current) {
      if (isMuted) {
        audioRef.current.volume = volume
        setIsMuted(false)
      } else {
        audioRef.current.volume = 0
        setIsMuted(true)
      }
    }
  }

  const formatTime = (time: number) => {
    if (isNaN(time)) return '0:00'
    const minutes = Math.floor(time / 60)
    const seconds = Math.floor(time % 60)
    return `${minutes}:${seconds.toString().padStart(2, '0')}`
  }

  const removeTrack = (id: string) => {
    const trackIndex = tracks.findIndex(t => t.id === id)
    if (trackIndex === -1) return

    const trackToRemove = tracks[trackIndex]
    
    // If removing the currently playing track, stop playback first
    if (currentTrackIndex === trackIndex) {
      if (audioRef.current) {
        audioRef.current.pause()
        audioRef.current.src = ''
        audioRef.current.load()
      }
      setCurrentTrackIndex(null)
      setIsPlaying(false)
    }
    
    // Clean up the object URL
    URL.revokeObjectURL(trackToRemove.url)
    createdUrlsRef.current.delete(trackToRemove.url)
    
    // Update tracks array
    const newTracks = tracks.filter(t => t.id !== id)
    setTracks(newTracks)
    
    // Adjust current track index if necessary
    if (currentTrackIndex !== null && currentTrackIndex > trackIndex) {
      setCurrentTrackIndex(currentTrackIndex - 1)
    }
  }

  const currentTrack = currentTrackIndex !== null ? tracks[currentTrackIndex] : null

  useEffect(() => {
    if (currentTrack && audioRef.current) {
      // Only restart playback if the track URL actually changed
      if (previousTrackUrlRef.current !== currentTrack.url) {
        audioRef.current.src = currentTrack.url
        audioRef.current.play()
        previousTrackUrlRef.current = currentTrack.url
      }
    } else {
      // No track selected, clear the reference
      previousTrackUrlRef.current = null
    }
  }, [currentTrackIndex, currentTrack])

  // Cleanup all object URLs on component unmount only
  useEffect(() => {
    return () => {
      // Revoke all object URLs to prevent memory leaks
      createdUrlsRef.current.forEach(url => {
        URL.revokeObjectURL(url)
      })
      createdUrlsRef.current.clear()
      
      // Clean up audio element
      if (audioRef.current) {
        audioRef.current.pause()
        audioRef.current.src = ''
        audioRef.current.load()
      }
    }
  }, [])

  return (
    <div className="min-h-screen bg-base-200">
      <div className="navbar bg-base-100 shadow-lg">
        <div className="flex-1">
          <a className="btn btn-ghost text-xl">
            <ListMusic className="w-6 h-6" />
            Leme Music Player
          </a>
        </div>
        <div className="flex-none gap-2">
          <select 
            className="select select-bordered select-sm"
            value={theme}
            onChange={(e) => setTheme(e.target.value)}
          >
            {themes.map(t => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="container mx-auto p-4 max-w-6xl">
        {tracks.length === 0 ? (
          <div
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            className="card bg-base-100 shadow-xl p-16 text-center cursor-pointer hover:bg-base-200 transition-colors"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload className="w-16 h-16 mx-auto mb-4 opacity-50" />
            <h2 className="text-2xl font-bold mb-2">Drop your music here</h2>
            <p className="text-base-content/70">or click to browse files</p>
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*"
              multiple
              className="hidden"
              onChange={(e) => handleFileSelect(e.target.files)}
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 card bg-base-100 shadow-xl">
              <div className="card-body">
                <div className="flex justify-between items-center mb-4">
                  <h2 className="card-title">
                    <ListMusic className="w-5 h-5" />
                    Playlist ({tracks.length})
                  </h2>
                  <button 
                    className="btn btn-sm btn-primary"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload className="w-4 h-4" />
                    Add Music
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="audio/*"
                    multiple
                    className="hidden"
                    onChange={(e) => handleFileSelect(e.target.files)}
                  />
                </div>
                
                <div className="overflow-y-auto" style={{maxHeight: '400px'}}>
                  <table className="table table-zebra">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Title</th>
                        <th>Duration</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {tracks.map((track, index) => (
                        <tr 
                          key={track.id}
                          className={`cursor-pointer hover ${currentTrackIndex === index ? 'active' : ''}`}
                          onClick={() => playTrack(index)}
                        >
                          <td>{index + 1}</td>
                          <td className="font-medium">{track.title}</td>
                          <td>{formatTime(track.duration)}</td>
                          <td>
                            <button
                              className="btn btn-ghost btn-sm btn-circle"
                              onClick={(e) => {
                                e.stopPropagation()
                                removeTrack(track.id)
                              }}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className="card bg-base-100 shadow-xl">
              <div className="card-body">
                <h2 className="card-title">Now Playing</h2>
                {currentTrack ? (
                  <div className="space-y-4">
                    <div className="text-center p-8 bg-base-200 rounded-lg">
                      <ListMusic className="w-24 h-24 mx-auto mb-4 opacity-50" />
                      <h3 className="text-xl font-bold">{currentTrack.title}</h3>
                    </div>
                    
                    <div className="space-y-2">
                      <input
                        type="range"
                        min="0"
                        max={duration || 0}
                        value={currentTime}
                        onChange={handleSeek}
                        className="range range-primary range-xs"
                      />
                      <div className="flex justify-between text-xs">
                        <span>{formatTime(currentTime)}</span>
                        <span>{formatTime(duration)}</span>
                      </div>
                    </div>

                    <div className="flex justify-center items-center gap-4">
                      <button
                        className={`btn btn-circle btn-sm ${isShuffle ? 'btn-primary' : 'btn-ghost'}`}
                        onClick={() => setIsShuffle(!isShuffle)}
                      >
                        <Shuffle className="w-4 h-4" />
                      </button>
                      
                      <button
                        className="btn btn-circle btn-ghost"
                        onClick={playPrevious}
                      >
                        <SkipBack className="w-5 h-5" />
                      </button>
                      
                      <button
                        className="btn btn-circle btn-primary btn-lg"
                        onClick={togglePlayPause}
                      >
                        {isPlaying ? (
                          <Pause className="w-6 h-6" />
                        ) : (
                          <Play className="w-6 h-6" />
                        )}
                      </button>
                      
                      <button
                        className="btn btn-circle btn-ghost"
                        onClick={playNext}
                      >
                        <SkipForward className="w-5 h-5" />
                      </button>
                      
                      <button
                        className={`btn btn-circle btn-sm ${repeatMode !== 'none' ? 'btn-primary' : 'btn-ghost'}`}
                        onClick={() => {
                          if (repeatMode === 'none') setRepeatMode('all')
                          else if (repeatMode === 'all') setRepeatMode('one')
                          else setRepeatMode('none')
                        }}
                      >
                        <Repeat className="w-4 h-4" />
                        {repeatMode === 'one' && <span className="text-xs absolute -top-1 -right-1">1</span>}
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <button onClick={toggleMute} className="btn btn-ghost btn-sm btn-circle">
                        {isMuted ? (
                          <VolumeX className="w-5 h-5" />
                        ) : (
                          <Volume2 className="w-5 h-5" />
                        )}
                      </button>
                      <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.01"
                        value={isMuted ? 0 : volume}
                        onChange={handleVolumeChange}
                        className="range range-xs flex-1"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="text-center p-8 opacity-50">
                    <ListMusic className="w-16 h-16 mx-auto mb-4" />
                    <p>Select a track to play</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      <audio
        ref={audioRef}
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={handleLoadedMetadata}
        onEnded={handleEnded}
      />
    </div>
  )
}

export default App
