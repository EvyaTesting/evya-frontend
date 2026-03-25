import React, { useState, useEffect, useRef } from 'react';
import { Bot, X, Send } from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import axios from 'axios';

const CopilotChat = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const messagesEndRef = useRef(null);

  useEffect(() => {
    setMessages([
      {
        id: 1,
        text: "👋 Hi! I'm your Copilot assistant.\n\n• Creating WhiteLabels\n• Managing Franchises\n• Sites & Stations\n\nHow can I help you?",
        sender: 'bot',
        timestamp: new Date()
      }
    ]);
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // 👉 PUSH BODY WHEN OPEN
  useEffect(() => {
    if (isOpen) {
      document.body.style.marginRight = "420px";
    } else {
      document.body.style.marginRight = "0px";
    }

    return () => {
      document.body.style.marginRight = "0px";
    };
  }, [isOpen]);

const sendMessage = async () => {
  if (!inputMessage.trim()) return;

  const userMsg = {
    id: Date.now(),
    text: inputMessage, 
    sender: 'user',
    timestamp: new Date()
  };

  setMessages(prev => [...prev, userMsg]);
  
  // Transform the message BEFORE sending to backend
  let transformedMessage = inputMessage;
  
  // Check if this is a whitelabel creation message
  if (inputMessage.toLowerCase().includes('add whitelabel') || 
      inputMessage.toLowerCase().includes('organization') ||
      inputMessage.toLowerCase().includes('contact')) {
    
    transformedMessage = transformToBackendFormat(inputMessage);
    console.log('=== MESSAGE TRANSFORMATION DEBUG ===');
    console.log('Original message:', inputMessage);
    console.log('Transformed message:', transformedMessage);
    console.log('=====================================');
  }
  
  setInputMessage('');
  setIsLoading(true);

  try {
    const payload = { message: transformedMessage };
    console.log('Sending payload to backend:', JSON.stringify(payload, null, 2));
    
    const res = await axios.post(
      'http://localhost:8800/api/copilot/chat',
      payload
    );

    console.log('Response from backend:', res.data.response);
    
    const raw = res.data.response;
    
    // 🔥 NEW: Check if the response is the form prompt (contains "To add a new WhiteLabel")
    if (raw.includes('To add a new WhiteLabel') && raw.includes('Required Fields')) {
      // This is the form prompt - user needs to provide all fields
      const botMsg = {
        id: Date.now() + 1,
        text: raw,
        sender: 'bot',
        timestamp: new Date()
      };
      setMessages(prev => [...prev, botMsg]);
    } 
    // Check if it's a success message
    else if (raw.includes('WhiteLabel created successfully')) {
      const botMsg = {
        id: Date.now() + 1,
        text: raw,
        sender: 'bot',
        timestamp: new Date()
      };
      setMessages(prev => [...prev, botMsg]);
    } 
    // Try to parse as user list
    else {
      const parsed = parseJavaMapString(raw);
      
      if (parsed && Array.isArray(parsed) && parsed.length > 0) {
        const users = formatUsers(parsed);
        const botMsg = {
          id: Date.now() + 1,
          sender: 'bot',
          type: 'users',
          data: users,
          text: `Found ${users.length} whitelabel users`,
          timestamp: new Date()
        };
        setMessages(prev => [...prev, botMsg]);
      } else {
        // Regular text response
        const botMsg = {
          id: Date.now() + 1,
          text: raw,
          sender: 'bot',
          timestamp: new Date()
        };
        setMessages(prev => [...prev, botMsg]);
      }
    }

    if (!isOpen) setUnreadCount(prev => prev + 1);

  } catch (err) {
    console.error('Error details:', err);
    console.error('Error response:', err.response);
    console.error('Error response data:', err.response?.data);
    
    let errorMessage = err.message;
    if (err.response?.data) {
      if (typeof err.response.data === 'string') {
        errorMessage = err.response.data;
      } else if (err.response.data.message) {
        errorMessage = err.response.data.message;
      } else if (err.response.data.error) {
        errorMessage = err.response.data.error;
      } else if (err.response.data.response) {
        errorMessage = err.response.data.response;
      }
    }
    
    setMessages(prev => [
      ...prev,
      { id: Date.now(), text: `❌ Server Error: ${errorMessage}`, sender: 'bot' }
    ]);
  } finally {
    setIsLoading(false);
  }
};
const transformToBackendFormat = (message) => {
  console.log('Original message:', message);
  
  // Check if it's a whitelabel creation message
  const isWhitelabelMsg = message.toLowerCase().includes('add whitelabel') || 
                          message.toLowerCase().includes('organization') ||
                          message.toLowerCase().includes('contact');
  
  if (!isWhitelabelMsg) {
    return message;
  }
  
  // First, clean up the message
  let cleanMessage = message.replace(/\s+/g, ' ').trim();
  console.log('Cleaned message:', cleanMessage);
  
  // Extract all field values using regex
  const extractValue = (regex, text) => {
    const match = text.match(regex);
    return match ? match[1].trim() : null;
  };
  
  // Extract each field
  const orgName = extractValue(/(?:organization|org)(?:\s+name)?:\s*([^:]+?)(?=\s*(?:contact|name|email|mobile|username|address|city|state|country|zip|$))/i, cleanMessage);
  const contact = extractValue(/(?:contact|name|point\s+of\s+contact):\s*([^:]+?)(?=\s*(?:email|mobile|username|address|city|state|country|zip|$))/i, cleanMessage);
  const email = extractValue(/email:\s*([^\s]+)/i, cleanMessage);
  const mobile = extractValue(/mobile(?:\s+number)?:\s*(\d{10})/i, cleanMessage);
  const username = extractValue(/username:\s*([^\s]+)/i, cleanMessage);
  const address = extractValue(/address:\s*([^:]+?)(?=\s*(?:city|state|country|zip|$))/i, cleanMessage);
  const city = extractValue(/city:\s*([^:]+?)(?=\s*(?:state|country|zip|$))/i, cleanMessage);
  const state = extractValue(/state:\s*([^:]+?)(?=\s*(?:country|zip|$))/i, cleanMessage);
  const country = extractValue(/country:\s*([^:]+?)(?=\s*(?:zip|$))/i, cleanMessage);
  const zipCode = extractValue(/(?:zip|zipcode|postal)(?:\s+code)?:\s*(\d{5,6})/i, cleanMessage);
  
  console.log('Extracted values:', {
    orgName, contact, email, mobile, username, 
    address, city, state, country, zipCode
  });
  
  // Build the message WITH commas for backend parsing
  const fields = [];
  if (orgName) fields.push(`organization: ${orgName}`);
  if (contact) fields.push(`contact: ${contact}`);
  if (email) fields.push(`email: ${email}`);
  if (mobile) fields.push(`mobile: ${mobile}`);
  if (username) fields.push(`username: ${username}`);
  if (address) fields.push(`address: ${address}`);
  if (city) fields.push(`city: ${city}`);
  if (state) fields.push(`state: ${state}`);
  if (country) fields.push(`country: ${country}`);
  if (zipCode) fields.push(`zip: ${zipCode}`);
  
  // If no fields were extracted, return original message
  if (fields.length === 0) {
    console.log('No fields extracted, returning original');
    return message;
  }
  
  // 🔥 KEY CHANGE: Use commas for backend parsing
  let transformedMessage = 'add whitelabel ' + fields.join(', ');
  
  console.log('Transformed message (with commas for backend):', transformedMessage);
  return transformedMessage;
};
  const parseJavaMapString = (input) => {
  try {
    if (!input.startsWith("[{")) return null;

    let jsonString = input.replace(/(\w+)=/g, '"$1":');

    jsonString = jsonString.replace(/:([^,}\]]+)/g, (match, value) => {
      if (value.trim() === 'null') return ':null';
      return `:"${value.trim()}"`;
    });

    return JSON.parse(jsonString);
  } catch (e) {
    console.error("Parse error:", e);
    return null;
  }
};

const formatUsers = (users) => {
  return users.map((user) => ({
    name: user.fullname || user.orgName || "Unknown",
    org: user.orgName || "N/A",
    email: user.email || "N/A",
    mobile: user.mobilenumber || "N/A"
  }));
};

  return (
    <>
 <Button
  variant="ghost"
  size="icon"
  className="relative bg-purple-100 hover:bg-purple-200 rounded-full"
  onClick={() => {
    setIsOpen(!isOpen);
    setUnreadCount(0);
  }}
>
  <Bot className="h-5 w-5 text-purple-700" />

  {unreadCount > 0 && (
    <Badge className="absolute -top-1 -right-1 bg-red-500">
      {unreadCount}
    </Badge>
  )}
</Button>

      {/* Sidebar */}
      {isOpen && (
        <div className="fixed top-0 right-0 h-full w-[420px] bg-white shadow-2xl z-50 flex flex-col border-l">

          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b">
            <div className="flex items-center gap-2">
              <Avatar className="h-8 w-8 bg-purple-600 text-white">
                <AvatarFallback>🤖</AvatarFallback>
              </Avatar>
              <div>
                <h3 className="font-semibold text-sm">Copilot</h3>
                <p className="text-xs text-gray-500">Ready to help</p>
              </div>
            </div>

            <Button variant="ghost" size="icon" onClick={() => setIsOpen(false)}>
              <X className="h-4 w-4" />
            </Button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 bg-gray-50">
            {messages.map(msg => (
              <div
                key={msg.id}
                className={`mb-4 flex ${
                  msg.sender === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                <div
                  className={`max-w-[80%] rounded-lg p-3 ${
                    msg.sender === 'user'
                      ? 'bg-purple-600 text-white'
                      : 'bg-white border shadow-sm'
                  }`}
                >
                 <div className="text-sm whitespace-pre-wrap">
  {msg.type === 'users' ? (
    <div className="space-y-3">
      <p className="font-medium text-gray-700">{msg.text}</p>

      {msg.data.map((user, i) => (
        <div
          key={i}
          className="border rounded-xl p-3 shadow-sm bg-gray-50"
        >
          <p className="font-semibold">👤 {user.name}</p>
          <p>🏢 {user.org}</p>
          <p>📧 {user.email}</p>
          <p>📱 {user.mobile}</p>
        </div>
      ))}
    </div>
  ) : (
    msg.text
  )}
</div>
                </div>
              </div>
            ))}

            {isLoading && <div className="text-sm text-gray-500">Typing...</div>}

            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <div className="p-3 border-t">
            <div className="flex gap-2">
              <Input
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
                placeholder="Message Copilot..."
              />
              <Button onClick={sendMessage}>
                <Send className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default CopilotChat;


//copilot.jsx