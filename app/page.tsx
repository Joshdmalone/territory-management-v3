"use client"

import React, { useState, useEffect, useMemo } from 'react'
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Calendar, MapPin, Users, AlertTriangle, Plus, X, Edit, Trash, Search, CheckCircle } from 'lucide-react'

// Types
interface Event {
  id: string
  clientId: string
  venueName: string
  venueAddress: string
  zipCode: string
  latitude: number
  longitude: number
  eventDate: string
  eventTime: string
  notes: string
  conflicts: string[]
}

interface Client {
  id: string
  name: string
  contactEmail: string
  contactPhone: string
  assignedZipCodes: string[]
  color: string
}

// Utility Functions
const generateId = () => Math.random().toString(36).substr(2, 9)

const haversineDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
  const R = 3959
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLon = (lon2 - lon1) * Math.PI / 180
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return R * c
}

const geocodeAddress = (address: string): { lat: number; lng: number } => {
  const hash = address.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0)
  return {
    lat: 40.7128 + (hash % 100) / 100,
    lng: -74.0060 + (hash % 100) / 100
  }
}

const extractZipCode = (address: string): string => {
  const zipMatch = address.match(/\b\d{5}\b/)
  return zipMatch ? zipMatch[0] : ''
}

// Sample Data
const initialClients: Client[] = [
  { id: '1', name: 'Acme Events', contactEmail: 'contact@acme.com', contactPhone: '555-0101', assignedZipCodes: ['10001', '10002', '10003'], color: '#3b82f6' },
  { id: '2', name: 'Premier Productions', contactEmail: 'info@premier.com', contactPhone: '555-0102', assignedZipCodes: ['10004', '10005'], color: '#10b981' },
  { id: '3', name: 'Elite Entertainment', contactEmail: 'hello@elite.com', contactPhone: '555-0103', assignedZipCodes: ['10006', '10007'], color: '#f59e0b' },
]

const initialEvents: Event[] = [
  {
    id: '1',
    clientId: '1',
    venueName: 'Grand Ballroom',
    venueAddress: '123 Main St, New York, NY 10001',
    zipCode: '10001',
    latitude: 40.7489,
    longitude: -73.9680,
    eventDate: '2024-02-15',
    eventTime: '18:00',
    notes: 'Corporate gala event',
    conflicts: []
  },
  {
    id: '2',
    clientId: '2',
    venueName: 'Riverside Convention Center',
    venueAddress: '456 River Rd, New York, NY 10004',
    zipCode: '10004',
    latitude: 40.7589,
    longitude: -73.9780,
    eventDate: '2024-02-15',
    eventTime: '19:00',
    notes: 'Product launch',
    conflicts: []
  }
]

export default function TerritoryManagementApp() {
  const [activeTab, setActiveTab] = useState<'map' | 'events' | 'clients'>('map')
  const [clients, setClients] = useState<Client[]>(initialClients)
  const [events, setEvents] = useState<Event[]>(initialEvents)
  const [showEventForm, setShowEventForm] = useState(false)
  const [showClientForm, setShowClientForm] = useState(false)
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null)
  const [selectedClient, setSelectedClient] = useState<Client | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [filterClient, setFilterClient] = useState<string>('all')
  const [filterConflicts, setFilterConflicts] = useState<string>('all')

  const [eventForm, setEventForm] = useState({
    clientId: '',
    venueName: '',
    venueAddress: '',
    eventDate: '',
    eventTime: '',
    notes: ''
  })

  const [clientForm, setClientForm] = useState({
    name: '',
    contactEmail: '',
    contactPhone: '',
    assignedZipCodes: ''
  })

  useEffect(() => {
    const savedClients = localStorage.getItem('territoryClients')
    const savedEvents = localStorage.getItem('territoryEvents')
    
    if (savedClients) setClients(JSON.parse(savedClients))
    if (savedEvents) setEvents(JSON.parse(savedEvents))
  }, [])

  useEffect(() => {
    localStorage.setItem('territoryClients', JSON.stringify(clients))
  }, [clients])

  useEffect(() => {
    localStorage.setItem('territoryEvents', JSON.stringify(events))
  }, [events])

  useEffect(() => {
    const updatedEvents = events.map(event => {
      const conflicts: string[] = []
      
      events.forEach(otherEvent => {
        if (event.id !== otherEvent.id && event.eventDate === otherEvent.eventDate) {
          const distance = haversineDistance(
            event.latitude,
            event.longitude,
            otherEvent.latitude,
            otherEvent.longitude
          )
          
          if (distance <= 15) {
            conflicts.push(otherEvent.id)
          }
        }
      })
      
      return { ...event, conflicts }
    })
    
    if (JSON.stringify(updatedEvents) !== JSON.stringify(events)) {
      setEvents(updatedEvents)
    }
  }, [events])

  const checkConflicts = (newEvent: Partial<Event>): string[] => {
    if (!newEvent.latitude || !newEvent.longitude || !newEvent.eventDate) return []
    
    const conflicts: string[] = []
    
    events.forEach(event => {
      if (event.eventDate === newEvent.eventDate) {
        const distance = haversineDistance(
          newEvent.latitude!,
          newEvent.longitude!,
          event.latitude,
          event.longitude
        )
        
        if (distance <= 15) {
          conflicts.push(event.id)
        }
      }
    })
    
    return conflicts
  }

  const checkZipCodeRights = (clientId: string, zipCode: string): boolean => {
    const client = clients.find(c => c.id === clientId)
    if (!client) return false
    
    const otherClientHasZip = clients.some(c => 
      c.id !== clientId && c.assignedZipCodes.includes(zipCode)
    )
    
    return !otherClientHasZip || client.assignedZipCodes.includes(zipCode)
  }

  const handleEventSubmit = () => {
    const coords = geocodeAddress(eventForm.venueAddress)
    const zipCode = extractZipCode(eventForm.venueAddress)
    
    if (!checkZipCodeRights(eventForm.clientId, zipCode)) {
      alert(`This zip code (${zipCode}) is assigned to another client. You cannot schedule events here.`)
      return
    }
    
    const newEvent: Event = {
      id: selectedEvent?.id || generateId(),
      clientId: eventForm.clientId,
      venueName: eventForm.venueName,
      venueAddress: eventForm.venueAddress,
      zipCode,
      latitude: coords.lat,
      longitude: coords.lng,
      eventDate: eventForm.eventDate,
      eventTime: eventForm.eventTime,
      notes: eventForm.notes,
      conflicts: []
    }
    
    const conflicts = checkConflicts(newEvent)
    
    if (conflicts.length > 0 && !selectedEvent) {
      const conflictDetails = conflicts.map(id => {
        const event = events.find(e => e.id === id)
        return event ? `${event.venueName} (${event.eventDate})` : ''
      }).join(', ')
      
      const proceed = window.confirm(
        `Warning: This event conflicts with ${conflicts.length} existing event(s): ${conflictDetails}. Do you want to proceed anyway?`
      )
      
      if (!proceed) return
    }
    
    if (selectedEvent) {
      setEvents(events.map(e => e.id === selectedEvent.id ? newEvent : e))
    } else {
      setEvents([...events, newEvent])
    }
    
    resetEventForm()
  }

  const resetEventForm = () => {
    setEventForm({
      clientId: '',
      venueName: '',
      venueAddress: '',
      eventDate: '',
      eventTime: '',
      notes: ''
    })
    setSelectedEvent(null)
    setShowEventForm(false)
  }

  const handleClientSubmit = () => {
    const zipCodes = clientForm.assignedZipCodes
      .split(',')
      .map(z => z.trim())
      .filter(z => z.match(/^\d{5}$/))
    
    const newClient: Client = {
      id: selectedClient?.id || generateId(),
      name: clientForm.name,
      contactEmail: clientForm.contactEmail,
      contactPhone: clientForm.contactPhone,
      assignedZipCodes: zipCodes,
      color: selectedClient?.color || `#${Math.floor(Math.random()*16777215).toString(16)}`
    }
    
    if (selectedClient) {
      setClients(clients.map(c => c.id === selectedClient.id ? newClient : c))
    } else {
      setClients([...clients, newClient])
    }
    
    resetClientForm()
  }

  const resetClientForm = () => {
    setClientForm({
      name: '',
      contactEmail: '',
      contactPhone: '',
      assignedZipCodes: ''
    })
    setSelectedClient(null)
    setShowClientForm(false)
  }

  const handleEditEvent = (event: Event) => {
    setSelectedEvent(event)
    setEventForm({
      clientId: event.clientId,
      venueName: event.venueName,
      venueAddress: event.venueAddress,
      eventDate: event.eventDate,
      eventTime: event.eventTime,
      notes: event.notes
    })
    setShowEventForm(true)
  }

  const handleEditClient = (client: Client) => {
    setSelectedClient(client)
    setClientForm({
      name: client.name,
      contactEmail: client.contactEmail,
      contactPhone: client.contactPhone,
      assignedZipCodes: client.assignedZipCodes.join(', ')
    })
    setShowClientForm(true)
  }

  const handleDeleteEvent = (id: string) => {
    if (window.confirm('Are you sure you want to delete this event?')) {
      setEvents(events.filter(e => e.id !== id))
    }
  }

  const handleDeleteClient = (id: string) => {
    if (window.confirm('Are you sure you want to delete this client?')) {
      setClients(clients.filter(c => c.id !== id))
      setEvents(events.filter(e => e.clientId !== id))
    }
  }

  const filteredEvents = useMemo(() => {
    return events.filter(event => {
      const matchesSearch = event.venueName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          event.venueAddress.toLowerCase().includes(searchTerm.toLowerCase())
      const matchesClient = filterClient === 'all' || event.clientId === filterClient
      const matchesConflicts = filterConflicts === 'all' || 
                              (filterConflicts === 'conflicts' && event.conflicts.length > 0) ||
                              (filterConflicts === 'no-conflicts' && event.conflicts.length === 0)
      
      return matchesSearch && matchesClient && matchesConflicts
    })
  }, [events, searchTerm, filterClient, filterConflicts])

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center space-x-3">
              <MapPin className="w-8 h-8 text-blue-600" />
              <h1 className="text-2xl font-bold text-gray-900">Territory Manager</h1>
            </div>
            
            <div className="flex items-center space-x-2">
              <Button onClick={() => setShowEventForm(true)} className="flex items-center space-x-2">
                <Plus className="w-4 h-4" />
                <span>New Event</span>
              </Button>
              <Button onClick={() => setShowClientForm(true)} variant="outline" className="flex items-center space-x-2">
                <Users className="w-4 h-4" />
                <span>New Client</span>
              </Button>
            </div>
          </div>
          
          <div className="flex space-x-8 border-t border-gray-200">
            <button
              onClick={() => setActiveTab('map')}
              className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                activeTab === 'map'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              Map View
            </button>
            <button
              onClick={() => setActiveTab('events')}
              className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                activeTab === 'events'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              Events
            </button>
            <button
              onClick={() => setActiveTab('clients')}
              className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                activeTab === 'clients'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              Clients
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {activeTab === 'map' && (
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Territory Map</CardTitle>
                <CardDescription>Visual representation of all scheduled events and their 15-mile radius zones</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="relative bg-gray-100 rounded-lg overflow-hidden" style={{ height: '600px' }}>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="relative w-full h-full">
                      {events.map(event => {
                        const client = clients.find(c => c.id === event.clientId)
                        const hasConflicts = event.conflicts.length > 0
                        
                        return (
                          <div
                            key={event.id}
                            className="absolute cursor-pointer group"
                            style={{
                              left: `${((event.longitude + 74.0060) / 0.5) * 100}%`,
                              top: `${((40.8 - event.latitude) / 0.2) * 100}%`,
                              transform: 'translate(-50%, -50%)'
                            }}
                            onClick={() => setSelectedEvent(event)}
                          >
                            <div
                              className={`absolute rounded-full border-2 opacity-20 ${
                                hasConflicts ? 'bg-red-500 border-red-600' : 'bg-blue-500 border-blue-600'
                              }`}
                              style={{
                                width: '120px',
                                height: '120px',
                                left: '50%',
                                top: '50%',
                                transform: 'translate(-50%, -50%)'
                              }}
                            />
                            
                            <div
                              className={`w-8 h-8 rounded-full border-2 shadow-lg flex items-center justify-center ${
                                hasConflicts
                                  ? 'bg-red-500 border-red-700'
                                  : 'bg-white border-gray-300'
                              }`}
                              style={{ backgroundColor: client?.color }}
                            >
                              <MapPin className="w-4 h-4 text-white" />
                            </div>
                            
                            <div className="absolute left-full ml-2 top-0 bg-white rounded-lg shadow-lg p-3 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-10">
                              <p className="font-semibold text-sm">{event.venueName}</p>
                              <p className="text-xs text-gray-600">{client?.name}</p>
                              <p className="text-xs text-gray-500">{event.eventDate}</p>
                              {hasConflicts && (
                                <p className="text-xs text-red-600 flex items-center mt-1">
                                  <AlertTriangle className="w-3 h-3 mr-1" />
                                  {event.conflicts.length} conflict(s)
                                </p>
                              )}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                  
                  <div className="absolute bottom-4 left-4 bg-white rounded-lg shadow-lg p-4 space-y-2">
                    <p className="font-semibold text-sm mb-2">Legend</p>
                    {clients.map(client => (
                      <div key={client.id} className="flex items-center space-x-2">
                        <div
                          className="w-4 h-4 rounded-full border-2 border-gray-300"
                          style={{ backgroundColor: client.color }}
                        />
                        <span className="text-xs">{client.name}</span>
                      </div>
                    ))}
                    <div className="flex items-center space-x-2 pt-2 border-t">
                      <div className="w-4 h-4 rounded-full bg-red-500 border-2 border-red-700" />
                      <span className="text-xs">Has Conflicts</span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {activeTab === 'events' && (
          <div className="space-y-6">
            <Card>
              <CardContent className="pt-6">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <Label htmlFor="search">Search Events</Label>
                    <div className="relative mt-1">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <Input
                        id="search"
                        placeholder="Search by venue or address..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="pl-10"
                      />
                    </div>
                  </div>
                  
                  <div>
                    <Label htmlFor="filterClient">Filter by Client</Label>
                    <Select value={filterClient} onValueChange={setFilterClient}>
                      <SelectTrigger id="filterClient" className="mt-1">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Clients</SelectItem>
                        {clients.map(client => (
                          <SelectItem key={client.id} value={client.id}>{client.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  
                  <div>
                    <Label htmlFor="filterConflicts">Filter by Status</Label>
                    <Select value={filterConflicts} onValueChange={setFilterConflicts}>
                      <SelectTrigger id="filterConflicts" className="mt-1">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Events</SelectItem>
                        <SelectItem value="conflicts">With Conflicts</SelectItem>
                        <SelectItem value="no-conflicts">No Conflicts</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </CardContent>
            </Card>

            <div className="grid grid-cols-1 gap-4">
              {filteredEvents.length === 0 ? (
                <Card>
                  <CardContent className="py-12 text-center">
                    <Calendar className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-500">No events found</p>
                  </CardContent>
                </Card>
              ) : (
                filteredEvents.map(event => {
                  const client = clients.find(c => c.id === event.clientId)
                  const hasConflicts = event.conflicts.length > 0
                  
                  return (
                    <Card key={event.id} className={hasConflicts ? 'border-red-300' : ''}>
                      <CardContent className="pt-6">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center space-x-3 mb-2">
                              <div
                                className="w-3 h-3 rounded-full"
                                style={{ backgroundColor: client?.color }}
                              />
                              <h3 className="text-lg font-semibold">{event.venueName}</h3>
                              {hasConflicts && (
                                <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800">
                                  <AlertTriangle className="w-3 h-3 mr-1" />
                                  {event.conflicts.length} Conflict(s)
                                </span>
                              )}
                              {!hasConflicts && (
                                <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                                  <CheckCircle className="w-3 h-3 mr-1" />
                                  Clear
                                </span>
                              )}
                            </div>
                            
                            <div className="space-y-1 text-sm text-gray-600">
                              <p><strong>Client:</strong> {client?.name}</p>
                              <p><strong>Address:</strong> {event.venueAddress}</p>
                              <p><strong>Zip Code:</strong> {event.zipCode}</p>
                              <p><strong>Date & Time:</strong> {event.eventDate} at {event.eventTime}</p>
                              {event.notes && <p><strong>Notes:</strong> {event.notes}</p>}
                            </div>
                            
                            {hasConflicts && (
                              <div className="mt-3 p-3 bg-red-50 rounded-lg">
                                <p className="text-sm font-medium text-red-800 mb-2">Conflicting Events:</p>
                                <ul className="space-y-1">
                                  {event.conflicts.map(conflictId => {
                                    const conflictEvent = events.find(e => e.id === conflictId)
                                    if (!conflictEvent) return null
                                    const distance = haversineDistance(
                                      event.latitude,
                                      event.longitude,
                                      conflictEvent.latitude,
                                      conflictEvent.longitude
                                    ).toFixed(1)
                                    return (
                                      <li key={conflictId} className="text-sm text-red-700">
                                        {conflictEvent.venueName} ({distance} miles away)
                                      </li>
                                    )
                                  })}
                                </ul>
                              </div>
                            )}
                          </div>
                          
                          <div className="flex space-x-2 ml-4">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleEditEvent(event)}
                            >
                              <Edit className="w-4 h-4" />
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleDeleteEvent(event.id)}
                            >
                              <Trash className="w-4 h-4" />
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  )
                })
              )}
            </div>
          </div>
        )}

        {activeTab === 'clients' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {clients.map(client => {
              const clientEvents = events.filter(e => e.clientId === client.id)
              
              return (
                <Card key={client.id}>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <div
                          className="w-4 h-4 rounded-full"
                          style={{ backgroundColor: client.color }}
                        />
                        <CardTitle className="text-lg">{client.name}</CardTitle>
                      </div>
                      <div className="flex space-x-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleEditClient(client)}
                        >
                          <Edit className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteClient(client.id)}
                        >
                          <Trash className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-2 text-sm">
                      <p><strong>Email:</strong> {client.contactEmail}</p>
                      <p><strong>Phone:</strong> {client.contactPhone}</p>
                      <p><strong>Events:</strong> {clientEvents.length}</p>
                    </div>
                    
                    <div>
                      <p className="text-sm font-semibold mb-2">Assigned Zip Codes ({client.assignedZipCodes.length})</p>
                      <div className="flex flex-wrap gap-2">
                        {client.assignedZipCodes.length > 0 ? (
                          client.assignedZipCodes.map(zip => (
                            <span
                              key={zip}
                              className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium bg-blue-100 text-blue-800"
                            >
                              {zip}
                            </span>
                          ))
                        ) : (
                          <span className="text-sm text-gray-500">No zip codes assigned</span>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}
      </main>

      {showEventForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-end">
          <div className="bg-white w-full max-w-md h-full overflow-y-auto shadow-xl">
            <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
              <h2 className="text-xl font-semibold">
                {selectedEvent ? 'Edit Event' : 'New Event'}
              </h2>
              <Button variant="ghost" size="sm" onClick={resetEventForm}>
                <X className="w-5 h-5" />
              </Button>
            </div>
            
            <div className="p-6 space-y-4">
              <div>
                <Label htmlFor="clientId">Client *</Label>
                <Select
                  value={eventForm.clientId}
                  onValueChange={(value) => setEventForm({ ...eventForm, clientId: value })}
                >
                  <SelectTrigger id="clientId" className="mt-1">
                    <SelectValue placeholder="Select a client" />
                  </SelectTrigger>
                  <SelectContent>
                    {clients.map(client => (
                      <SelectItem key={client.id} value={client.id}>{client.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div>
                <Label htmlFor="venueName">Venue Name *</Label>
                <Input
                  id="venueName"
                  value={eventForm.venueName}
                  onChange={(e) => setEventForm({ ...eventForm, venueName: e.target.value })}
                  placeholder="Grand Ballroom"
                  className="mt-1"
                />
              </div>
              
              <div>
                <Label htmlFor="venueAddress">Venue Address *</Label>
                <Input
                  id="venueAddress"
                  value={eventForm.venueAddress}
                  onChange={(e) => setEventForm({ ...eventForm, venueAddress: e.target.value })}
                  placeholder="123 Main St, New York, NY 10001"
                  className="mt-1"
                />
                <p className="text-xs text-gray-500 mt-1">Include zip code for territory validation</p>
              </div>
              
              <div>
                <Label htmlFor="eventDate">Event Date *</Label>
                <Input
                  id="eventDate"
                  type="date"
                  value={eventForm.eventDate}
                  onChange={(e) => setEventForm({ ...eventForm, eventDate: e.target.value })}
                  className="mt-1"
                />
              </div>
              
              <div>
                <Label htmlFor="eventTime">Event Time *</Label>
                <Input
                  id="eventTime"
                  type="time"
                  value={eventForm.eventTime}
                  onChange={(e) => setEventForm({ ...eventForm, eventTime: e.target.value })}
                  className="mt-1"
                />
              </div>
              
              <div>
                <Label htmlFor="notes">Notes</Label>
                <Textarea
                  id="notes"
                  value={eventForm.notes}
                  onChange={(e) => setEventForm({ ...eventForm, notes: e.target.value })}
                  placeholder="Additional event details..."
                  className="mt-1"
                  rows={4}
                />
              </div>
              
              <div className="flex space-x-3 pt-4">
                <Button
                  onClick={handleEventSubmit}
                  disabled={!eventForm.clientId || !eventForm.venueName || !eventForm.venueAddress || !eventForm.eventDate || !eventForm.eventTime}
                  className="flex-1"
                >
                  {selectedEvent ? 'Update Event' : 'Create Event'}
                </Button>
                <Button variant="outline" onClick={resetEventForm}>
                  Cancel
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showClientForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-end">
          <div className="bg-white w-full max-w-md h-full overflow-y-auto shadow-xl">
            <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
              <h2 className="text-xl font-semibold">
                {selectedClient ? 'Edit Client' : 'New Client'}
              </h2>
              <Button variant="ghost" size="sm" onClick={resetClientForm}>
                <X className="w-5 h-5" />
              </Button>
            </div>
            
            <div className="p-6 space-y-4">
              <div>
                <Label htmlFor="name">Client Name *</Label>
                <Input
                  id="name"
                  value={clientForm.name}
                  onChange={(e) => setClientForm({ ...clientForm, name: e.target.value })}
                  placeholder="Acme Events"
                  className="mt-1"
                />
              </div>
              
              <div>
                <Label htmlFor="contactEmail">Contact Email *</Label>
                <Input
                  id="contactEmail"
                  type="email"
                  value={clientForm.contactEmail}
                  onChange={(e) => setClientForm({ ...clientForm, contactEmail: e.target.value })}
                  placeholder="contact@acme.com"
                  className="mt-1"
                />
              </div>
              
              <div>
                <Label htmlFor="contactPhone">Contact Phone *</Label>
                <Input
                  id="contactPhone"
                  type="tel"
                  value={clientForm.contactPhone}
                  onChange={(e) => setClientForm({ ...clientForm, contactPhone: e.target.value })}
                  placeholder="555-0101"
                  className="mt-1"
                />
              </div>
              
              <div>
                <Label htmlFor="assignedZipCodes">Assigned Zip Codes</Label>
                <Textarea
                  id="assignedZipCodes"
                  value={clientForm.assignedZipCodes}
                  onChange={(e) => setClientForm({ ...clientForm, assignedZipCodes: e.target.value })}
                  placeholder="10001, 10002, 10003"
                  className="mt-1"
                  rows={3}
                />
                <p className="text-xs text-gray-500 mt-1">Enter zip codes separated by commas</p>
              </div>
              
              <div className="flex space-x-3 pt-4">
                <Button
                  onClick={handleClientSubmit}
                  disabled={!clientForm.name || !clientForm.contactEmail || !clientForm.contactPhone}
                  className="flex-1"
                >
                  {selectedClient ? 'Update Client' : 'Create Client'}
                </Button>
                <Button variant="outline" onClick={resetClientForm}>
                  Cancel
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// END OF FILE