import type { ComponentProps, ComponentRef, ReactNode } from "react";
import { forwardRef, useEffect, useMemo, useState } from "react";
import type { Key } from "@react-types/shared";
import {
  Accordion,
  AccordionItem,
  Autocomplete,
  AutocompleteItem,
  Avatar,
  Badge,
  Button,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  Checkbox,
  CheckboxGroup,
  Chip,
  Divider,
  Dropdown,
  DropdownItem,
  DropdownMenu,
  DropdownSection,
  DropdownTrigger,
  Input,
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
  Textarea,
  Tooltip,
  User,
  cn,
  type ButtonProps,
  type CardProps,
  type ChipProps,
  type InputProps,
} from "@heroui/react";
import { matchSearchValues } from "../../../shared/search";
import { renderSearchHighlightedText } from "../../utils/searchHighlight";

export const UiButton = forwardRef<ComponentRef<typeof Button>, ButtonProps>(
  function UiButton(
    { variant = "flat", radius = "md", className, ...props },
    ref,
  ) {
    return (
      <Button
        ref={ref}
        radius={radius}
        variant={variant}
        className={cn("ui-button font-medium", className)}
        {...props}
      />
    );
  },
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
      "ui-card border border-divider bg-content1 text-foreground",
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
  className,
  classNames,
  ...props
}: InputProps) => (
  <Input
    radius={radius}
    variant={variant}
    className={cn("ui-input", className)}
    classNames={{
      ...classNames,
      base: cn("ui-input__base", classNames?.base),
      label: cn("text-[var(--text-secondary)]", classNames?.label),
      input: cn(
        "border-0 bg-transparent p-0 text-foreground outline-none focus:outline-none focus:ring-0",
        classNames?.input,
      ),
      inputWrapper: cn(
        "border border-divider bg-content1 shadow-none data-[hover=true]:border-[var(--border-strong)]",
        "group-data-[focus=true]:border-primary",
        classNames?.inputWrapper,
      ),
    }}
    {...props}
  />
);

export interface UiAutocompleteOption {
  label: ReactNode;
  value: string;
  description?: ReactNode;
}

interface UiAutocompleteProps {
  value?: string;
  options: UiAutocompleteOption[];
  onChange?: (value: string) => void;
  placeholder?: string;
  isDisabled?: boolean;
  className?: string;
  ariaLabel?: string;
}

const getAutocompleteLabelText = (label: ReactNode, fallback: string) => {
  if (typeof label === "string" || typeof label === "number") {
    return String(label);
  }
  return fallback;
};

const getAutocompleteItemKey = (value: string, query: string) =>
  JSON.stringify([value, query]);

const getAutocompleteValueFromKey = (key: Key) => {
  try {
    const parsed = JSON.parse(String(key));
    if (Array.isArray(parsed) && typeof parsed[0] === "string") {
      return parsed[0];
    }
  } catch {
    // Older collection keys may already be raw option values.
  }
  return String(key);
};

const renderHighlightedAutocompleteLabel = (
  label: ReactNode,
  value: string,
  query: string,
) => {
  const labelText = getAutocompleteLabelText(label, value);
  const highlighted = renderSearchHighlightedText(labelText, query);
  return highlighted === labelText ? label : highlighted;
};

export const UiAutocomplete = ({
  value = "",
  options,
  onChange,
  placeholder,
  isDisabled,
  className,
  ariaLabel,
}: UiAutocompleteProps) => {
  const selectedOption = useMemo(
    () => options.find((option) => option.value === value),
    [options, value],
  );
  const selectedLabelText = selectedOption
    ? getAutocompleteLabelText(selectedOption.label, selectedOption.value)
    : "";
  const [inputValue, setInputValue] = useState(selectedLabelText || value);

  useEffect(() => {
    setInputValue(selectedLabelText || value);
  }, [selectedLabelText, value]);

  const filteredOptions = useMemo(() => {
    const query = inputValue.trim();

    return options
      .filter((option) => {
        const labelText = getAutocompleteLabelText(option.label, option.value);
        if (!query) return true;
        return matchSearchValues(
          [{ value: labelText, weight: 2 }, { value: option.value }],
          query,
        ).matched;
      })
      .map((option) => {
        const labelText = getAutocompleteLabelText(option.label, option.value);
        return {
          ...option,
          itemKey: getAutocompleteItemKey(option.value, inputValue),
          labelText,
          highlightedLabel: renderHighlightedAutocompleteLabel(
            option.label,
            option.value,
            inputValue,
          ),
        };
      });
  }, [inputValue, options]);

  const selectedKey =
    value && selectedOption ? getAutocompleteItemKey(value, inputValue) : null;

  return (
    <Autocomplete
      allowsCustomValue
      aria-label={ariaLabel || placeholder || "Select option"}
      placeholder={placeholder}
      items={filteredOptions}
      inputValue={inputValue}
      selectedKey={selectedKey}
      isDisabled={isDisabled}
      disableAnimation
      onInputChange={(nextValue) => {
        setInputValue(nextValue);
        onChange?.(nextValue);
      }}
      onSelectionChange={(key) => {
        if (key == null) return;
        const selectedValue = getAutocompleteValueFromKey(key);
        const selectedOption = options.find(
          (option) => option.value === selectedValue,
        );
        const nextValue = selectedOption?.value || selectedValue;
        setInputValue(
          selectedOption
            ? getAutocompleteLabelText(selectedOption.label, nextValue)
            : nextValue,
        );
        onChange?.(nextValue);
      }}
      className={cn("ui-autocomplete", className)}
      classNames={{
        base: "ui-autocomplete__base",
        listboxWrapper: "bg-content1",
        popoverContent:
          "border border-divider bg-content1 text-foreground shadow-lg",
        selectorButton: "text-[var(--text-secondary)]",
      }}
      inputProps={{
        classNames: {
          input:
            "border-0 bg-transparent p-0 text-foreground outline-none focus:outline-none focus:ring-0",
          inputWrapper:
            "border border-divider bg-content1 shadow-none data-[hover=true]:border-[var(--border-strong)] group-data-[focus=true]:border-primary",
        },
      }}
    >
      {(option) => (
        <AutocompleteItem
          key={option.itemKey}
          description={option.description}
          startContent={
            <span className="ui-autocomplete__option-label" aria-hidden="true">
              {option.highlightedLabel}
            </span>
          }
          classNames={{
            title: "sr-only",
          }}
          textValue={option.labelText}
        >
          {option.labelText}
        </AutocompleteItem>
      )}
    </Autocomplete>
  );
};

type UiTextareaProps = ComponentProps<typeof Textarea>;

export const UiTextarea = ({
  variant = "bordered",
  radius = "md",
  className,
  classNames,
  ...props
}: UiTextareaProps) => (
  <Textarea
    radius={radius}
    variant={variant}
    className={cn("ui-textarea", className)}
    classNames={{
      ...classNames,
      base: cn("ui-textarea__base", classNames?.base),
      label: cn("text-[var(--text-secondary)]", classNames?.label),
      input: cn(
        "border-0 bg-transparent p-0 text-foreground outline-none focus:outline-none focus:ring-0",
        classNames?.input,
      ),
      inputWrapper: cn(
        "border border-divider bg-content1 shadow-none data-[hover=true]:border-[var(--border-strong)]",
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
    className={cn("ui-chip border-divider", className)}
    {...props}
  />
);

export interface UiSelectOption {
  label: ReactNode;
  value: string;
  description?: ReactNode;
}

interface UiSelectProps {
  value?: string;
  options: UiSelectOption[];
  onChange?: (value: string) => void;
  placeholder?: string;
  isDisabled?: boolean;
  className?: string;
  ariaLabel?: string;
  renderValue?: ComponentProps<typeof Select>["renderValue"];
}

const readSelectionKey = (keys: "all" | Iterable<unknown>) => {
  if (keys === "all") return undefined;
  const [firstKey] = Array.from(keys);
  return firstKey == null ? undefined : String(firstKey);
};

export const UiSelect = ({
  value,
  options,
  onChange,
  placeholder,
  isDisabled,
  className,
  ariaLabel,
  renderValue,
}: UiSelectProps) => {
  const safeValue = useMemo(
    () =>
      value && options.some((option) => option.value === value)
        ? value
        : undefined,
    [options, value],
  );
  return (
    <Select
      aria-label={ariaLabel || placeholder || "Select option"}
      placeholder={placeholder}
      items={options}
      selectedKeys={safeValue ? new Set<Key>([safeValue]) : new Set<Key>()}
      isDisabled={isDisabled}
      disableAnimation
      onSelectionChange={(keys) => {
        const nextValue = readSelectionKey(keys);
        if (nextValue != null) onChange?.(nextValue);
      }}
      renderValue={renderValue}
      className={cn("ui-select", className)}
      classNames={{
        base: "ui-select__base",
        trigger:
          "ui-select__trigger min-h-10 rounded-[var(--radius-md)] border border-divider bg-content1 px-3 shadow-none data-[hover=true]:border-[var(--border-strong)]",
        value: "text-foreground",
        popoverContent:
          "border border-divider bg-content1 text-foreground shadow-lg",
        selectorIcon: "text-[var(--text-secondary)]",
      }}
    >
      {(option) => (
        <SelectItem
          key={option.value}
          description={option.description}
          textValue={
            typeof option.label === "string" ? option.label : option.value
          }
        >
          {option.label}
        </SelectItem>
      )}
    </Select>
  );
};

interface UiPageHeaderProps {
  title: ReactNode;
  description?: ReactNode;
  onBack?: () => void;
  backLabel?: string;
  meta?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

export const UiPageHeader = ({
  title,
  description,
  onBack,
  backLabel,
  meta,
  actions,
  className,
}: UiPageHeaderProps) => (
  <div className={cn("ui-page-header", className)}>
    <div className="ui-page-header__main">
      {onBack ? (
        <UiButton
          isIconOnly
          aria-label={
            backLabel || (typeof title === "string" ? title : undefined)
          }
          radius="full"
          className="ui-page-header__back"
          onPress={onBack}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="ui-page-header__back-icon"
          >
            <path
              d="M19 12H5m7-7-7 7 7 7"
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
            />
          </svg>
        </UiButton>
      ) : null}
      <div className="ui-page-header__text">
        <div className="ui-page-header__title">{title}</div>
        {description ? (
          <div className="ui-page-header__description">{description}</div>
        ) : null}
      </div>
    </div>
    {meta ? <div className="ui-page-header__meta">{meta}</div> : null}
    {actions ? <div className="ui-page-header__actions">{actions}</div> : null}
  </div>
);

interface UiSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  isDisabled?: boolean;
  className?: string;
}

export const UiSwitch = ({
  checked,
  onChange,
  isDisabled,
  className,
}: UiSwitchProps) => (
  <Switch
    size="sm"
    isSelected={checked}
    onValueChange={onChange}
    isDisabled={isDisabled}
    className={cn("ui-switch", className)}
    classNames={{
      base: "ui-switch__base inline-flex items-center p-0",
      wrapper:
        "ui-switch__track rounded-full border border-divider transition-colors duration-200 group-data-[selected=true]:bg-primary group-data-[selected=true]:border-primary/20",
      thumb: "ui-switch__thumb shadow-sm",
    }}
  />
);

interface UiModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  title?: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: ComponentProps<typeof Modal>["size"];
  hideCloseButton?: boolean;
  shouldBlockScroll?: boolean;
}

export const UiModal = ({
  isOpen,
  onOpenChange,
  title,
  description,
  children,
  footer,
  size = "lg",
  hideCloseButton,
  shouldBlockScroll = true,
}: UiModalProps) => (
  <Modal
    isOpen={isOpen}
    onOpenChange={onOpenChange}
    size={size}
    hideCloseButton={hideCloseButton}
    shouldBlockScroll={shouldBlockScroll}
    classNames={{
      base: "border border-divider bg-content1 text-foreground",
      backdrop: "bg-black/35 backdrop-blur-sm",
      closeButton: "text-[var(--text-secondary)]",
    }}
  >
    <ModalContent>
      <>
        {title ? (
          <ModalHeader className="flex flex-col gap-1 pb-3">
            <div>{title}</div>
            {description ? (
              <div className="text-sm font-normal text-[var(--text-secondary)]">
                {description}
              </div>
            ) : null}
          </ModalHeader>
        ) : null}
        <ModalBody className="pb-2">{children}</ModalBody>
        {footer ? <ModalFooter>{footer}</ModalFooter> : null}
      </>
    </ModalContent>
  </Modal>
);

interface UiConfirmDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  confirmText: string;
  cancelText: string;
  onConfirm: () => Promise<void> | void;
  confirmColor?: "primary" | "danger";
}

export const UiConfirmDialog = ({
  isOpen,
  onOpenChange,
  title,
  description,
  confirmText,
  cancelText,
  onConfirm,
  confirmColor = "primary",
}: UiConfirmDialogProps) => {
  const [confirming, setConfirming] = useState(false);

  const handleConfirm = async () => {
    try {
      setConfirming(true);
      await onConfirm();
      onOpenChange(false);
    } catch (error) {
      console.error("Confirm action failed:", error);
    } finally {
      setConfirming(false);
    }
  };

  return (
    <UiModal
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      footer={
        <>
          <UiButton variant="light" onPress={() => onOpenChange(false)}>
            {cancelText}
          </UiButton>
          <UiButton
            color={confirmColor}
            variant={confirmColor === "danger" ? "solid" : "solid"}
            isLoading={confirming}
            onPress={() => void handleConfirm()}
          >
            {confirmText}
          </UiButton>
        </>
      }
      size="md"
    >
      {null}
    </UiModal>
  );
};

interface UiSectionCardProps {
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}

export const UiSectionCard = ({
  title,
  description,
  actions,
  children,
  className,
}: UiSectionCardProps) => (
  <UiCard className={cn("ui-section-card p-5", className)}>
    {title || description || actions ? (
      <div className="mb-4 flex items-start justify-between gap-4">
        <div className="min-w-0">
          {title ? (
            <div className="text-[15px] font-semibold text-foreground">
              {title}
            </div>
          ) : null}
          {description ? (
            <div className="mt-1 text-sm text-[var(--text-secondary)]">
              {description}
            </div>
          ) : null}
        </div>
        {actions ? (
          <div className="flex shrink-0 items-center gap-2">{actions}</div>
        ) : null}
      </div>
    ) : null}
    {children}
  </UiCard>
);

interface UiFieldRowProps {
  children: ReactNode;
  className?: string;
}

export const UiFieldRow = ({ children, className }: UiFieldRowProps) => (
  <div
    className={cn(
      "ui-field-row rounded-[var(--radius-md)] border border-divider bg-content2 px-4 py-3",
      className,
    )}
  >
    {children}
  </div>
);

type UiToolbarInputProps = InputProps;

export const UiToolbarInput = ({
  className,
  classNames,
  ...props
}: UiToolbarInputProps) => (
  <UiInput
    {...props}
    radius="full"
    className={cn("ui-toolbar-input", className)}
    classNames={{
      ...classNames,
      base: cn("ui-toolbar-input__base", classNames?.base),
      inputWrapper: cn(
        "ui-toolbar-input__wrapper h-10 min-h-10 rounded-full px-4",
        classNames?.inputWrapper,
      ),
    }}
  />
);

interface UiStatusChipProps extends Omit<ChipProps, "color"> {
  tone?: "default" | "success" | "danger" | "warning" | "primary";
}

export const UiStatusChip = ({
  tone = "default",
  className,
  ...props
}: UiStatusChipProps) => {
  const toneClassName =
    tone === "success"
      ? "bg-success/10 text-success"
      : tone === "danger"
        ? "bg-danger/10 text-danger"
        : tone === "warning"
          ? "bg-warning/10 text-warning-700"
          : tone === "primary"
            ? "bg-primary/10 text-primary"
            : "bg-content2 text-[var(--text-secondary)]";

  return (
    <UiChip
      {...props}
      className={cn(
        "ui-status-chip rounded-full border-0",
        toneClassName,
        className,
      )}
    />
  );
};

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
};

export type { ButtonProps, CardProps, ChipProps, InputProps };
