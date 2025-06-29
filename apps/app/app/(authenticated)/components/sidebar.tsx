'use client';

import { OrganizationSwitcher, UserButton } from '@repo/auth/client';
import { ModeToggle } from '@repo/design-system/components/mode-toggle';
import { Button } from '@repo/design-system/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@repo/design-system/components/ui/dropdown-menu';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarTrigger,
  useSidebar,
} from '@repo/design-system/components/ui/sidebar';
import { NotificationsTrigger } from '@repo/notifications/components/trigger';
import {
  BarChart3,
  FileText,
  LifeBuoyIcon,
  MessageCircleIcon,
  MoreHorizontalIcon,
  SearchIcon,
  SendIcon,
  Settings2Icon,
  ShieldCheck,
  Upload,
  Users,
  Webhook,
} from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

type GlobalSidebarProperties = {
  readonly children: ReactNode;
};

const data = {
  user: {
    name: 'Evalia User',
    email: 'user@company.com',
    avatar: '/avatars/user.jpg',
  },
  navMain: [
    {
      title: 'AI Assistant',
      url: '/chat',
      icon: MessageCircleIcon,
      isActive: true,
      description: 'Document analysis and Q&A',
    },
    {
      title: 'Trust Analysis',
      url: '/trust-upload',
      icon: ShieldCheck,
      description: 'Vendor risk assessment',
    },
    {
      title: 'Document Search',
      url: '/search',
      icon: SearchIcon,
      description: 'Find and analyze documents',
    },
  ],
  navSecondary: [
    {
      title: 'Webhooks',
      url: '/webhooks',
      icon: Webhook,
    },
    {
      title: 'Support',
      url: '#',
      icon: LifeBuoyIcon,
    },
    {
      title: 'Feedback',
      url: '#',
      icon: SendIcon,
    },
  ],
  reports: [
    {
      name: 'Trust Reports',
      url: '#',
      icon: BarChart3,
      count: '12',
    },
    {
      name: 'Vendor Analysis',
      url: '#',
      icon: Users,
      count: '8',
    },
    {
      name: 'Document Library',
      url: '#',
      icon: FileText,
      count: '34',
    },
  ],
};

export const GlobalSidebar = ({ children }: GlobalSidebarProperties) => {
  const sidebar = useSidebar();

  return (
    <>
      <Sidebar
        variant="inset"
        collapsible="icon"
        className="border-sidebar-border bg-sidebar text-sidebar-foreground"
      >
        <SidebarHeader className="border-sidebar-border border-b bg-primary-900/50">
          <div className="flex h-16 shrink-0 items-center gap-2 px-4">
            <SidebarTrigger variant="ghost" size="icon" className="-ml-1" />
            <div className="flex items-center gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-600 font-bold text-sm text-white">
                E
              </div>
              <div className="flex flex-col">
                <div className="font-semibold text-sidebar-foreground text-sm">
                  Evalia
                </div>
                <div className="text-sidebar-foreground/70 text-xs">
                  Procurement Intelligence
                </div>
              </div>
            </div>
          </div>
        </SidebarHeader>

        <SidebarContent className="px-2 py-4">
          {/* Main Navigation */}
          <SidebarGroup>
            <SidebarGroupLabel className="mb-2 font-medium text-sidebar-foreground/70 text-xs uppercase tracking-wider">
              Platform
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {data.navMain.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      asChild
                      tooltip={item.description}
                      isActive={item.isActive}
                      className="group text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                    >
                      <Link
                        href={item.url}
                        className="flex items-center gap-3 rounded-lg px-3 py-2"
                      >
                        <item.icon className="h-4 w-4" />
                        <span className="font-medium">{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>

          {/* Recent Reports */}
          <SidebarGroup>
            <SidebarGroupLabel className="mb-2 font-medium text-sidebar-foreground/70 text-xs uppercase tracking-wider">
              Recent Reports
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {data.reports.map((item) => (
                  <SidebarMenuItem key={item.name}>
                    <SidebarMenuButton
                      asChild
                      className="group text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                    >
                      <Link
                        href={item.url}
                        className="flex items-center gap-3 rounded-lg px-3 py-2"
                      >
                        <item.icon className="h-4 w-4" />
                        <span className="flex-1 font-medium">{item.name}</span>
                        <span className="rounded-full bg-primary-500/20 px-2 py-0.5 text-primary-300 text-xs">
                          {item.count}
                        </span>
                      </Link>
                    </SidebarMenuButton>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <SidebarMenuAction
                          showOnHover
                          className="text-sidebar-foreground/50 hover:text-sidebar-foreground"
                        >
                          <MoreHorizontalIcon className="h-4 w-4" />
                          <span className="sr-only">More</span>
                        </SidebarMenuAction>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent
                        className="w-48 rounded-lg border-border bg-card"
                        side={sidebar.state === 'collapsed' ? 'right' : 'right'}
                        align="start"
                      >
                        <DropdownMenuItem className="cursor-pointer hover:bg-accent">
                          <FileText className="mr-2 h-4 w-4" />
                          <span>View Report</span>
                        </DropdownMenuItem>
                        <DropdownMenuItem className="cursor-pointer hover:bg-accent">
                          <Upload className="mr-2 h-4 w-4" />
                          <span>Export</span>
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem className="cursor-pointer text-destructive hover:bg-destructive/10">
                          <span>Delete</span>
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>

          {/* Secondary Navigation */}
          <SidebarGroup className="mt-auto">
            <SidebarGroupContent>
              <SidebarMenu>
                {data.navSecondary.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      asChild
                      size="sm"
                      className="text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                    >
                      <Link
                        href={item.url}
                        className="flex items-center gap-3 rounded-lg px-3 py-2"
                      >
                        <item.icon className="h-4 w-4" />
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>

        <SidebarFooter className="border-sidebar-border border-t bg-primary-900/30">
          <div className="flex items-center justify-between gap-2 px-4 py-3">
            <div className="flex items-center gap-3">
              <UserButton
                appearance={{
                  elements: {
                    avatarBox: 'h-8 w-8',
                    userButtonPopoverCard: 'bg-card border-border',
                    userButtonPopoverFooter: 'hidden',
                  },
                }}
              />
              <div className="flex min-w-0 flex-col">
                <OrganizationSwitcher
                  appearance={{
                    elements: {
                      organizationSwitcherTrigger:
                        'text-sidebar-foreground hover:bg-sidebar-accent p-0 border-0 shadow-none',
                      organizationSwitcherPopoverCard: 'bg-card border-border',
                    },
                  }}
                />
              </div>
            </div>
            <div className="flex items-center gap-1">
              <div className="text-sidebar-foreground/70 hover:text-sidebar-foreground">
                <NotificationsTrigger />
              </div>
              <div className="text-sidebar-foreground/70 hover:text-sidebar-foreground">
                <ModeToggle />
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="p-1 text-sidebar-foreground/70 hover:text-sidebar-foreground"
              >
                <Settings2Icon className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </SidebarFooter>
      </Sidebar>

      <SidebarInset>
        <div className="flex flex-1 flex-col gap-4 p-4 lg:gap-6 lg:p-6">
          {children}
        </div>
      </SidebarInset>
    </>
  );
};
