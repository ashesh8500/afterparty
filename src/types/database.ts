export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type PresenceStatus = 'offline' | 'online' | 'in_room' | 'invisible';
export type RoomPrivacy = 'open' | 'knock' | 'invite_only' | 'locked';
export type RoomStatus = 'active' | 'idle' | 'ended';
export type RoomRole = 'owner' | 'moderator' | 'member';
export type FriendRequestStatus = 'pending' | 'accepted' | 'rejected' | 'cancelled';
export type RoomInviteStatus = 'pending' | 'accepted' | 'declined' | 'revoked';
export type RoomKnockStatus = 'pending' | 'accepted' | 'rejected' | 'cancelled';
export type VisibilityMode = 'visible' | 'invisible';

export interface NotificationPreferences {
  invites: boolean;
  knocks: boolean;
  friendActivity: boolean;
}

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          username: string | null;
          display_name: string | null;
          avatar_path: string | null;
          avatar_url: string | null;
          vibe: string | null;
          presence_status: PresenceStatus;
          visibility_mode: VisibilityMode;
          current_room_id: string | null;
          last_seen_at: string | null;
          notification_preferences: NotificationPreferences;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          username?: string | null;
          display_name?: string | null;
          avatar_path?: string | null;
          avatar_url?: string | null;
          vibe?: string | null;
          presence_status?: PresenceStatus;
          visibility_mode?: VisibilityMode;
          current_room_id?: string | null;
          last_seen_at?: string | null;
          notification_preferences?: NotificationPreferences;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database['public']['Tables']['profiles']['Insert']>;
      };
      friendships: {
        Row: {
          id: string;
          user_one_id: string;
          user_two_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_one_id: string;
          user_two_id: string;
          created_at?: string;
        };
        Update: {
          created_at?: string;
        };
      };
      friend_requests: {
        Row: {
          id: string;
          sender_id: string;
          receiver_id: string;
          status: FriendRequestStatus;
          created_at: string;
          responded_at: string | null;
        };
        Insert: {
          id?: string;
          sender_id: string;
          receiver_id: string;
          status?: FriendRequestStatus;
          created_at?: string;
          responded_at?: string | null;
        };
        Update: Partial<Database['public']['Tables']['friend_requests']['Insert']>;
      };
      rooms: {
        Row: {
          id: string;
          host_id: string;
          name: string;
          privacy: RoomPrivacy;
          status: RoomStatus;
          created_at: string;
          updated_at: string;
          last_activity_at: string;
          ended_at: string | null;
        };
        Insert: {
          id?: string;
          host_id: string;
          name: string;
          privacy?: RoomPrivacy;
          status?: RoomStatus;
          created_at?: string;
          updated_at?: string;
          last_activity_at?: string;
          ended_at?: string | null;
        };
        Update: Partial<Database['public']['Tables']['rooms']['Insert']>;
      };
      room_members: {
        Row: {
          id: string;
          room_id: string;
          user_id: string;
          role: RoomRole;
          joined_at: string;
          last_seen_at: string;
          left_at: string | null;
        };
        Insert: {
          id?: string;
          room_id: string;
          user_id: string;
          role?: RoomRole;
          joined_at?: string;
          last_seen_at?: string;
          left_at?: string | null;
        };
        Update: Partial<Database['public']['Tables']['room_members']['Insert']>;
      };
      room_invites: {
        Row: {
          id: string;
          room_id: string;
          sender_id: string;
          recipient_id: string;
          status: RoomInviteStatus;
          created_at: string;
          responded_at: string | null;
        };
        Insert: {
          id?: string;
          room_id: string;
          sender_id: string;
          recipient_id: string;
          status?: RoomInviteStatus;
          created_at?: string;
          responded_at?: string | null;
        };
        Update: Partial<Database['public']['Tables']['room_invites']['Insert']>;
      };
      room_knocks: {
        Row: {
          id: string;
          room_id: string;
          requester_id: string;
          responder_id: string | null;
          status: RoomKnockStatus;
          created_at: string;
          responded_at: string | null;
        };
        Insert: {
          id?: string;
          room_id: string;
          requester_id: string;
          responder_id?: string | null;
          status?: RoomKnockStatus;
          created_at?: string;
          responded_at?: string | null;
        };
        Update: Partial<Database['public']['Tables']['room_knocks']['Insert']>;
      };
      messages: {
        Row: {
          id: string;
          room_id: string;
          sender_id: string;
          body: string;
          kind: 'text';
          metadata: Json | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          room_id: string;
          sender_id: string;
          body: string;
          kind?: 'text';
          metadata?: Json | null;
          created_at?: string;
        };
        Update: Partial<Database['public']['Tables']['messages']['Insert']>;
      };
      push_tokens: {
        Row: {
          id: string;
          user_id: string;
          token: string;
          platform: string;
          device_name: string | null;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          token: string;
          platform: string;
          device_name?: string | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database['public']['Tables']['push_tokens']['Insert']>;
      };
      notification_events: {
        Row: {
          id: string;
          user_id: string;
          actor_id: string | null;
          room_id: string | null;
          type: string;
          payload: Json | null;
          read_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          actor_id?: string | null;
          room_id?: string | null;
          type: string;
          payload?: Json | null;
          read_at?: string | null;
          created_at?: string;
        };
        Update: Partial<Database['public']['Tables']['notification_events']['Insert']>;
      };
    };
    Functions: {
      create_room: {
        Args: {
          p_name: string;
          p_privacy: RoomPrivacy;
          p_invited_user_ids?: string[] | null;
        };
        Returns: string;
      };
      enter_room: {
        Args: {
          p_room_id: string;
        };
        Returns: boolean;
      };
      leave_room: {
        Args: {
          p_room_id: string;
        };
        Returns: boolean;
      };
      record_presence: {
        Args: {
          p_state: PresenceStatus;
          p_room_id?: string | null;
        };
        Returns: boolean;
      };
      request_friend: {
        Args: {
          p_receiver_id: string;
        };
        Returns: string;
      };
      respond_to_friend_request: {
        Args: {
          p_request_id: string;
          p_accept: boolean;
        };
        Returns: boolean;
      };
      knock_room: {
        Args: {
          p_room_id: string;
        };
        Returns: string;
      };
      respond_to_knock: {
        Args: {
          p_knock_id: string;
          p_accept: boolean;
        };
        Returns: boolean;
      };
      send_room_invites: {
        Args: {
          p_room_id: string;
          p_recipient_ids: string[];
        };
        Returns: number;
      };
      respond_to_invite: {
        Args: {
          p_invite_id: string;
          p_accept: boolean;
        };
        Returns: boolean;
      };
      room_access_snapshot: {
        Args: {
          p_room_id: string;
        };
        Returns: {
          room_id: string;
          room_name: string;
          privacy: RoomPrivacy;
          host_id: string;
          can_view: boolean;
          can_join: boolean;
          can_manage: boolean;
          occupancy: number;
          invite_status: RoomInviteStatus | null;
          knock_status: RoomKnockStatus | null;
        }[];
      };
    };
    Enums: {
      presence_status: PresenceStatus;
      room_privacy: RoomPrivacy;
      room_status: RoomStatus;
      room_role: RoomRole;
      friend_request_status: FriendRequestStatus;
      room_invite_status: RoomInviteStatus;
      room_knock_status: RoomKnockStatus;
      visibility_mode: VisibilityMode;
    };
  };
}

export type Profile = Database['public']['Tables']['profiles']['Row'];
export type Room = Database['public']['Tables']['rooms']['Row'];
export type RoomMember = Database['public']['Tables']['room_members']['Row'];
export type Message = Database['public']['Tables']['messages']['Row'];
export type FriendRequest = Database['public']['Tables']['friend_requests']['Row'];
export type Friendship = Database['public']['Tables']['friendships']['Row'];
export type RoomInvite = Database['public']['Tables']['room_invites']['Row'];
export type RoomKnock = Database['public']['Tables']['room_knocks']['Row'];
