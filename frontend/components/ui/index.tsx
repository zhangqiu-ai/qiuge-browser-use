import {
  Button,
  Card,
  Chip,
  Input,
  type ButtonProps,
  type CardProps,
  type ChipProps,
  type InputProps,
  cn,
} from "@heroui/react";

export const UiButton = ({
  variant = "flat",
  radius = "md",
  className,
  ...props
}: ButtonProps) => (
  <Button
    radius={radius}
    variant={variant}
    className={cn("font-medium", className)}
    {...props}
  />
);

export const UiCard = ({
  shadow = "none",
  radius = "lg",
  className,
  classNames,
  ...props
}: CardProps) => (
  <Card
    radius={radius}
    shadow={shadow}
    className={cn(
      "border border-divider bg-content1 text-foreground",
      className,
    )}
    classNames={{
      ...classNames,
      base: cn(classNames?.base),
    }}
    {...props}
  />
);

export const UiInput = ({
  variant = "bordered",
  radius = "md",
  classNames,
  ...props
}: InputProps) => (
  <Input
    radius={radius}
    variant={variant}
    classNames={{
      ...classNames,
      label: cn("text-[var(--text-secondary)]", classNames?.label),
      input: cn("text-foreground", classNames?.input),
      inputWrapper: cn(
        "border-divider bg-content1 data-[hover=true]:border-[var(--border-strong)]",
        "group-data-[focus=true]:border-primary",
        classNames?.inputWrapper,
      ),
    }}
    {...props}
  />
);

export const UiChip = ({
  variant = "flat",
  radius = "sm",
  className,
  ...props
}: ChipProps) => (
  <Chip
    radius={radius}
    variant={variant}
    className={cn("border-divider", className)}
    {...props}
  />
);

export {
  Accordion,
  AccordionItem,
  Autocomplete,
  AutocompleteItem,
  Avatar,
  Badge,
  CardBody,
  CardFooter,
  CardHeader,
  Checkbox,
  CheckboxGroup,
  Divider,
  Dropdown,
  DropdownItem,
  DropdownMenu,
  DropdownSection,
  DropdownTrigger,
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalHeader,
  Pagination,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Progress,
  Radio,
  RadioGroup,
  ScrollShadow,
  Select,
  SelectItem,
  Skeleton,
  Slider,
  Spinner,
  Switch,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
  Tabs,
  Tooltip,
  User,
} from "@heroui/react";

export type { ButtonProps, CardProps, ChipProps, InputProps };
