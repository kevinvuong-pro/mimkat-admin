'use client';

import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { usePathname } from 'next/navigation';

import {
  useSidebar,
  SidebarMenu,
  SidebarGroup,
  SidebarMenuSub,
  SidebarMenuItem,
  SidebarMenuBadge,
  SidebarGroupLabel,
  SidebarMenuButton,
  SidebarMenuSubItem,
  SidebarGroupContent,
  SidebarMenuSubButton,
} from '@/components/ui/sidebar';
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useI18n } from '@/providers/i18n-provider';
import type { NavGroup, NavMainItem } from '@/types/sidebar';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';

interface NavMainProps {
  readonly items: readonly NavGroup[];
}

const IsComingSoon = () => {
  const { t } = useI18n();

  return (
    <span className="bg-muted text-muted-foreground ml-auto rounded-md px-1.5 py-0.5 text-[10px] font-medium">
      {t.sidebar.soon}
    </span>
  );
};

const NavItemExpanded = ({
  item,
  isActive,
  onNavigate,
  isSubmenuOpen,
}: {
  item: NavMainItem;
  onNavigate: () => void;
  isSubmenuOpen: (subItems?: NavMainItem['subItems']) => boolean;
  isActive: (url: string, subItems?: NavMainItem['subItems']) => boolean;
}) => {
  return (
    <Collapsible
      asChild
      key={item.title}
      className="group/collapsible"
      defaultOpen={isSubmenuOpen(item.subItems)}
    >
      <SidebarMenuItem>
        <CollapsibleTrigger asChild>
          {item.subItems ? (
            <SidebarMenuButton
              tooltip={item.title}
              disabled={item.comingSoon}
              isActive={isActive(item.url, item.subItems)}
            >
              {item.icon && <item.icon />}
              <span>{item.title}</span>
              {item.comingSoon && <IsComingSoon />}
              <ChevronRight className="ml-auto transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90" />
            </SidebarMenuButton>
          ) : (
            <SidebarMenuButton
              asChild
              tooltip={item.title}
              isActive={isActive(item.url)}
              aria-disabled={item.comingSoon}
            >
              <Link
                href={item.url}
                prefetch={false}
                onClick={onNavigate}
                target={item.newTab ? '_blank' : undefined}
              >
                {item.icon && <item.icon />}
                <span>{item.title}</span>
                {item.comingSoon && <IsComingSoon />}
              </Link>
            </SidebarMenuButton>
          )}
        </CollapsibleTrigger>
        {item.badge && <SidebarMenuBadge>{item.badge}</SidebarMenuBadge>}
        {item.subItems && (
          <CollapsibleContent>
            <SidebarMenuSub>
              {item.subItems.map((subItem) => (
                <SidebarMenuSubItem key={subItem.title}>
                  <SidebarMenuSubButton
                    asChild
                    isActive={isActive(subItem.url)}
                    aria-disabled={subItem.comingSoon}
                  >
                    <Link
                      prefetch={false}
                      href={subItem.url}
                      onClick={onNavigate}
                      target={subItem.newTab ? '_blank' : undefined}
                    >
                      {subItem.icon && <subItem.icon />}
                      <span>{subItem.title}</span>
                      {subItem.comingSoon && <IsComingSoon />}
                    </Link>
                  </SidebarMenuSubButton>
                </SidebarMenuSubItem>
              ))}
            </SidebarMenuSub>
          </CollapsibleContent>
        )}
      </SidebarMenuItem>
    </Collapsible>
  );
};

const NavItemCollapsed = ({
  item,
  isActive,
}: {
  item: NavMainItem;
  isActive: (url: string, subItems?: NavMainItem['subItems']) => boolean;
}) => {
  return (
    <SidebarMenuItem key={item.title}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <SidebarMenuButton
            tooltip={item.title}
            disabled={item.comingSoon}
            isActive={isActive(item.url, item.subItems)}
          >
            {item.icon && <item.icon />}
            <span>{item.title}</span>
            {item.badge && <SidebarMenuBadge>{item.badge}</SidebarMenuBadge>}
            <ChevronRight />
          </SidebarMenuButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="right" align="start" className="w-50 space-y-1">
          {item.subItems?.map((subItem) => (
            <DropdownMenuItem asChild key={subItem.title}>
              <SidebarMenuSubButton
                asChild
                key={subItem.title}
                className="focus-visible:ring-0"
                isActive={isActive(subItem.url)}
                aria-disabled={subItem.comingSoon}
              >
                <Link
                  prefetch={false}
                  href={subItem.url}
                  target={subItem.newTab ? '_blank' : undefined}
                >
                  {subItem.icon && <subItem.icon className="[&>svg]:text-sidebar-foreground" />}
                  <span>{subItem.title}</span>
                  {subItem.comingSoon && <IsComingSoon />}
                </Link>
              </SidebarMenuSubButton>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </SidebarMenuItem>
  );
};

export function NavMain({ items }: NavMainProps) {
  const path = usePathname();

  const { state, isMobile, setOpenMobile } = useSidebar();

  const handleNavigate = () => {
    if (isMobile) setOpenMobile(false);
  };

  const allItemUrls = items.flatMap((group) =>
    group.items.flatMap((item) => [item.url, ...(item.subItems?.map((sub) => sub.url) ?? [])]),
  );

  const isItemActive = (url: string, subItems?: NavMainItem['subItems']) => {
    if (subItems?.length) {
      return subItems.some((sub) => path === sub.url || path.startsWith(`${sub.url}/`));
    }
    if (path === url) return true;
    if (!path.startsWith(`${url}/`)) return false;
    // Do not highlight a parent prefix item when a more specific sibling nav URL matches
    const hasMoreSpecificSibling = allItemUrls.some(
      (otherUrl) =>
        otherUrl !== url &&
        otherUrl.startsWith(`${url}/`) &&
        (path === otherUrl || path.startsWith(`${otherUrl}/`)),
    );
    return !hasMoreSpecificSibling;
  };

  const isSubmenuOpen = (subItems?: NavMainItem['subItems']) => {
    return subItems?.some((sub) => path === sub.url || path.startsWith(`${sub.url}/`)) ?? false;
  };

  return (
    <>
      {items.map((group) => (
        <SidebarGroup key={group.id}>
          {group.label && <SidebarGroupLabel>{group.label}</SidebarGroupLabel>}
          <SidebarGroupContent className="flex flex-col gap-2">
            <SidebarMenu>
              {group.items.map((item) => {
                if (state === 'collapsed' && !isMobile) {
                  // If no subItems, just render the button as a link
                  if (!item.subItems) {
                    return (
                      <SidebarMenuItem key={item.title}>
                        <SidebarMenuButton
                          asChild
                          className="relative"
                          tooltip={item.title}
                          aria-disabled={item.comingSoon}
                          isActive={isItemActive(item.url)}
                        >
                          <Link
                            href={item.url}
                            prefetch={false}
                            target={item.newTab ? '_blank' : undefined}
                          >
                            {item.icon && <item.icon />}
                            <span>{item.title}</span>
                            {item.badge && (
                              <>
                                <span
                                  aria-hidden="true"
                                  className="bg-destructive ring-sidebar absolute top-1.5 right-1.5 size-2 rounded-full ring-2"
                                />
                                <span className="sr-only">{item.badge}</span>
                              </>
                            )}
                          </Link>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    );
                  }
                  // Otherwise, render the dropdown as before
                  return <NavItemCollapsed item={item} key={item.title} isActive={isItemActive} />;
                }
                // Expanded view
                return (
                  <NavItemExpanded
                    item={item}
                    key={item.title}
                    isActive={isItemActive}
                    onNavigate={handleNavigate}
                    isSubmenuOpen={isSubmenuOpen}
                  />
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      ))}
    </>
  );
}
