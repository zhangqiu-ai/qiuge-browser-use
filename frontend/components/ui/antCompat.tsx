/* eslint-disable react-refresh/only-export-components */
import {
  cloneElement,
  createContext,
  isValidElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type HTMLAttributes,
  type ReactElement,
  type ReactNode,
} from "react";
import dayjs from "dayjs";
import { uiToast } from "./toast";

type Key = string | number;
type NamePath = string | number | Array<string | number>;
export type ModalProps = Record<string, any>;
export type DrawerProps = Record<string, any>;
type CompatRule = {
  required?: boolean;
  message?: ReactNode;
  pattern?: RegExp;
  validator?: (_rule: any, value: any) => void | Promise<void>;
  [key: string]: any;
};

const cx = (...values: Array<string | false | null | undefined>) =>
  values.filter(Boolean).join(" ");

const toPath = (name?: NamePath): Array<string | number> => {
  if (name == null) return [];
  return Array.isArray(name) ? name : [name];
};

const getPathValue = (source: any, name?: NamePath) =>
  toPath(name).reduce((value, key) => value?.[key], source);

const setPathValue = (source: any, name: NamePath, value: any) => {
  const path = toPath(name);
  if (path.length === 0) return value;
  const next = Array.isArray(source) ? [...source] : { ...(source || {}) };
  let cursor = next;
  path.forEach((key, index) => {
    if (index === path.length - 1) {
      cursor[key] = value;
      return;
    }
    const current = cursor[key];
    const followingKey = path[index + 1];
    cursor[key] = Array.isArray(current)
      ? [...current]
      : current && typeof current === "object"
        ? { ...current }
        : typeof followingKey === "number"
          ? []
          : {};
    cursor = cursor[key];
  });
  return next;
};

const getEventValue = (eventOrValue: any, valuePropName = "value") => {
  if (eventOrValue?.target) {
    if (valuePropName === "checked") return eventOrValue.target.checked;
    return eventOrValue.target.value;
  }
  return eventOrValue;
};

export interface FormInstance {
  getFieldsValue: () => any;
  getFieldValue: (name: NamePath) => any;
  setFieldsValue: (values: Record<string, any>) => void;
  setFieldValue: (name: NamePath, value: any) => void;
  setFields: (
    fields: Array<{ name: NamePath; value?: any; [key: string]: any }>,
  ) => void;
  validateFields: (...args: any[]) => Promise<any>;
  resetFields: () => void;
  submit: () => void;
  __subscribe: (listener: () => void) => () => void;
  __setSubmit: (submit: () => void) => void;
  __valuesRef: { current: any };
  __initialRef: { current: any };
}

const createFormInstance = (): FormInstance => {
  const valuesRef = { current: {} as any };
  const initialRef = { current: {} as any };
  const listeners = new Set<() => void>();
  let submitHandler = () => {};
  const notify = () => listeners.forEach((listener) => listener());

  return {
    getFieldsValue: () => valuesRef.current,
    getFieldValue: (name) => getPathValue(valuesRef.current, name),
    setFieldsValue: (values) => {
      valuesRef.current = { ...valuesRef.current, ...values };
      notify();
    },
    setFieldValue: (name, value) => {
      valuesRef.current = setPathValue(valuesRef.current, name, value);
      notify();
    },
    setFields: (fields) => {
      fields.forEach((field) => {
        valuesRef.current = setPathValue(
          valuesRef.current,
          field.name,
          field.value,
        );
      });
      notify();
    },
    validateFields: async () => valuesRef.current,
    resetFields: () => {
      valuesRef.current = { ...initialRef.current };
      notify();
    },
    submit: () => submitHandler(),
    __subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    __setSubmit: (submit) => {
      submitHandler = submit;
    },
    __valuesRef: valuesRef,
    __initialRef: initialRef,
  };
};

const FormContext = createContext<FormInstance | null>(null);

interface FormProps {
  form?: FormInstance;
  layout?: string;
  initialValues?: Record<string, any>;
  onFinish?: (values: any) => void;
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
  [key: string]: any;
}

interface FormItemProps {
  name?: NamePath;
  label?: ReactNode;
  rules?: Array<CompatRule | ((form: FormInstance) => CompatRule)>;
  valuePropName?: string;
  children?: ReactNode | ((form: FormInstance) => ReactNode);
  className?: string;
  style?: CSSProperties;
  initialValue?: any;
  hidden?: boolean;
  extra?: ReactNode;
  shouldUpdate?: boolean | ((prevValues: any, currentValues: any) => boolean);
  getValueFromEvent?: (...args: any[]) => any;
  [key: string]: any;
}

interface FormListField {
  key: number;
  name: number;
}

interface FormListOperation {
  add: (value?: any) => void;
  remove: (index: number | number[]) => void;
}

const FormRoot = ({
  form: providedForm,
  initialValues,
  onFinish,
  children,
  className,
  style,
}: FormProps) => {
  const fallbackFormRef = useRef<FormInstance>();
  if (!fallbackFormRef.current) fallbackFormRef.current = createFormInstance();
  const form = providedForm || fallbackFormRef.current;
  const [, forceRender] = useState(0);

  useEffect(() => form.__subscribe(() => forceRender((value) => value + 1)), [
    form,
  ]);

  useEffect(() => {
    if (!initialValues) return;
    form.__initialRef.current = initialValues;
    form.setFieldsValue(initialValues);
  }, [form, initialValues]);

  const submit = useCallback(() => {
    onFinish?.(form.getFieldsValue());
  }, [form, onFinish]);

  useEffect(() => {
    form.__setSubmit(submit);
  }, [form, submit]);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    submit();
  };

  return (
    <FormContext.Provider value={form}>
      <form
        className={cx("compat-form", className)}
        style={style}
        onSubmit={handleSubmit}
      >
        {children}
      </form>
    </FormContext.Provider>
  );
};

const FormItem = ({
  name,
  label,
  valuePropName = "value",
  children,
  className,
  style,
  initialValue,
  hidden,
  extra,
}: FormItemProps) => {
  const form = useContext(FormContext);
  useEffect(() => {
    if (
      form &&
      name != null &&
      initialValue !== undefined &&
      form.getFieldValue(name) === undefined
    ) {
      form.setFieldValue(name, initialValue);
    }
  }, [form, initialValue, name]);
  if (hidden) return null;
  const value = form && name != null ? form.getFieldValue(name) : undefined;
  const child =
    typeof children === "function"
      ? (children as (form: FormInstance) => ReactNode)(form as FormInstance)
      : isValidElement(children)
        ? cloneElement(children as ReactElement<any>, {
            [valuePropName]: value ?? (valuePropName === "checked" ? false : ""),
            onChange: (...args: any[]) => {
              const original = (children as ReactElement<any>).props.onChange;
              original?.(...args);
              if (form && name != null) {
                form.setFieldValue(name, getEventValue(args[0], valuePropName));
              }
            },
          })
        : children;

  return (
    <label className={cx("compat-form-item", className)} style={style}>
      {label ? <span className="compat-form-item__label">{label}</span> : null}
      <span className="compat-form-item__control">{child}</span>
      {extra ? <span className="compat-form-item__extra">{extra}</span> : null}
    </label>
  );
};

const FormList = ({
  name,
  initialValue = [],
  children,
}: {
  name: NamePath;
  initialValue?: any[];
  children: (
    fields: FormListField[],
    operations: FormListOperation,
  ) => ReactNode;
}) => {
  const form = useContext(FormContext);
  const values = form?.getFieldValue(name);
  const list = Array.isArray(values) ? values : initialValue;

  useEffect(() => {
    if (form && form.getFieldValue(name) == null) {
      form.setFieldValue(name, initialValue);
    }
  }, [form, initialValue, name]);

  const operations = {
    add: (value: any = {}) => form?.setFieldValue(name, [...list, value]),
    remove: (indexOrIndexes: number | number[]) => {
      const indexes = new Set(
        Array.isArray(indexOrIndexes) ? indexOrIndexes : [indexOrIndexes],
      );
      form?.setFieldValue(
        name,
        list.filter((_, index) => !indexes.has(index)),
      );
    },
  };

  return children(
    list.map((_, index) => ({ key: index, name: index })),
    operations,
  );
};

export const Form = Object.assign(FormRoot, {
  Item: FormItem,
  List: FormList,
  useForm: () => {
    const formRef = useRef<FormInstance>();
    if (!formRef.current) formRef.current = createFormInstance();
    return [formRef.current] as [FormInstance];
  },
});

interface ButtonProps
  extends Omit<HTMLAttributes<HTMLButtonElement>, "type" | "onClick" | "title"> {
  type?: "primary" | "default" | "link" | "text" | "dashed";
  danger?: boolean;
  icon?: ReactNode;
  size?: "small" | "middle" | "large";
  htmlType?: "button" | "submit" | "reset";
  loading?: boolean;
  disabled?: boolean;
  onClick?: (event: any) => void;
  block?: boolean;
  [key: string]: any;
}

export const Button = ({
  type = "default",
  danger,
  icon,
  size = "middle",
  htmlType = "button",
  loading,
  disabled,
  block,
  className,
  children,
  onClick,
  ...props
}: ButtonProps) => (
  <button
    {...props}
    type={htmlType}
    disabled={disabled || loading}
    className={cx(
      "compat-button",
      `compat-button--${type}`,
      `compat-button--${size}`,
      danger && "compat-button--danger",
      block && "compat-button--block",
      className,
    )}
    onClick={onClick}
  >
    {icon ? <span className="compat-button__icon">{icon}</span> : null}
    {children ? <span>{children}</span> : null}
  </button>
);

interface CompatInputProps
  extends Omit<
    React.InputHTMLAttributes<HTMLInputElement>,
    "onChange" | "onClick" | "onFocus" | "onKeyDown" | "prefix" | "size"
  > {
  prefix?: ReactNode;
  allowClear?: boolean;
  showCount?: boolean;
  onChange?: (event: any) => void;
  onClick?: (event: any) => void;
  onFocus?: (event: any) => void;
  onKeyDown?: (event: any) => void;
  [key: string]: any;
}

interface CompatTextAreaProps
  extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "onChange"> {
  onChange?: (event: any) => void;
  showCount?: boolean;
  [key: string]: any;
}

const TextArea = ({
  rows = 3,
  className,
  ...props
}: CompatTextAreaProps) => (
  <textarea
    rows={rows}
    className={cx("compat-input compat-textarea", className)}
    {...props}
  />
);

const SearchInput = ({
  onSearch,
  allowClear,
  onChange,
  className,
  ...props
}: CompatInputProps & { onSearch?: (value: string) => void }) => {
  const { prefix, showCount, ...inputProps } = props;
  void prefix;
  void showCount;
  const value = props.value == null ? "" : String(props.value);
  return (
    <span className={cx("compat-search", className)}>
      <input
        {...inputProps}
        value={value}
        className="compat-input compat-search__input"
        onChange={onChange}
        onKeyDown={(event) => {
          inputProps.onKeyDown?.(event);
          if (event.key === "Enter") onSearch?.(value);
        }}
      />
      {allowClear && value ? (
        <button
          type="button"
          className="compat-search__clear"
          onClick={() =>
            onChange?.({
              target: { value: "" },
            } as React.ChangeEvent<HTMLInputElement>)
          }
        >
          ×
        </button>
      ) : null}
      <button
        type="button"
        className="compat-search__button"
        aria-label="Search"
        onClick={() => onSearch?.(value)}
      >
        <svg
          viewBox="0 0 24 24"
          width="18"
          height="18"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="7" />
          <path d="m16 16 4 4" />
        </svg>
      </button>
    </span>
  );
};

const InputBase = ({
  className,
  prefix,
  ...props
}: CompatInputProps) => (
  <span className="compat-input-affix">
    {prefix ? <span className="compat-input-affix__prefix">{prefix}</span> : null}
    <input className={cx("compat-input", className)} {...props} />
  </span>
);

export const Input = Object.assign(InputBase, {
  Search: SearchInput,
  TextArea,
  Password: InputBase,
});

export const InputNumber = ({
  className,
  onChange,
  ...props
}: Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange"> & {
  onChange?: (value: number | null) => void;
  addonAfter?: ReactNode;
  precision?: number;
  [key: string]: any;
}) => (
  <input
    {...props}
    type="number"
    className={cx("compat-input", className)}
    onChange={(event) =>
      onChange?.(event.target.value === "" ? null : Number(event.target.value))
    }
  />
);

export const DatePicker = ({
  value,
  onChange,
  className,
  style,
}: {
  value?: any;
  onChange?: (value: any) => void;
  className?: string;
  style?: CSSProperties;
  showTime?: boolean;
  format?: string;
  [key: string]: any;
}) => {
  const stringValue =
    value && typeof value.format === "function"
      ? value.format("YYYY-MM-DD")
      : value
        ? String(value).slice(0, 10)
        : "";
  return (
    <input
      type="date"
      value={stringValue}
      className={cx("compat-input", className)}
      style={style}
      onChange={(event) => {
        onChange?.(event.target.value ? dayjs(event.target.value) : null);
      }}
    />
  );
};

const Option = ({ children }: { value: string; children?: ReactNode }) => (
  <>{children}</>
);

export const Select = Object.assign(
  ({
    value,
    mode,
    onChange,
    children,
    options,
    placeholder,
    className,
    style,
  }: {
    value?: any;
    mode?: "multiple";
    onChange?: (value: any) => void;
    children?: ReactNode;
    options?: Array<{ value: any; label: ReactNode }>;
    placeholder?: string;
    className?: string;
    style?: CSSProperties;
    showSearch?: boolean;
    allowClear?: boolean;
    optionFilterProp?: string;
    notFoundContent?: ReactNode;
    suffixIcon?: ReactNode;
    popupClassName?: string;
    onDropdownVisibleChange?: (open: boolean) => void;
    [key: string]: any;
  }) => {
    const childOptions = useMemo(
      () =>
        (Array.isArray(children) ? children : [children])
          .filter(isValidElement)
          .map((child: any) => ({
            value: child.props.value,
            label: child.props.children,
          })),
      [children],
    );
    const optionList = options || childOptions;
    const selectedValues = Array.isArray(value) ? value.map(String) : [];
    return (
      <select
        multiple={mode === "multiple"}
        value={mode === "multiple" ? selectedValues : (value ?? "")}
        className={cx("compat-input compat-select", className)}
        style={style}
        onChange={(event) => {
          if (mode === "multiple") {
            onChange?.(
              Array.from(event.currentTarget.selectedOptions).map(
                (item) => item.value,
              ),
            );
            return;
          }
          onChange?.(event.target.value);
        }}
      >
        {placeholder && mode !== "multiple" ? (
          <option value="">{placeholder}</option>
        ) : null}
        {optionList.map((option) => (
          <option key={String(option.value)} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    );
  },
  { Option },
);

export const Switch = ({
  checked,
  onChange,
  checkedChildren,
  unCheckedChildren,
  disabled,
}: {
  checked?: boolean;
  onChange?: (checked: boolean) => void;
  checkedChildren?: ReactNode;
  unCheckedChildren?: ReactNode;
  disabled?: boolean;
  size?: string;
}) => (
  <button
    type="button"
    disabled={disabled}
    className={cx("compat-switch", checked && "compat-switch--checked")}
    onClick={() => onChange?.(!checked)}
  >
    <span className="compat-switch__thumb" />
    <span className="compat-switch__label">
      {checked ? checkedChildren : unCheckedChildren}
    </span>
  </button>
);

export const Space = ({
  children,
  size = 8,
  wrap,
  className,
  style,
  direction,
}: {
  children?: ReactNode;
  size?: number | number[] | "small" | "middle" | "large";
  wrap?: boolean;
  align?: string;
  className?: string;
  style?: CSSProperties;
  direction?: string;
  [key: string]: any;
}) => {
  const gap =
    typeof size === "number"
      ? size
      : size === "large"
        ? 16
        : size === "middle"
          ? 12
          : 8;
  return (
    <span
      className={cx(
        "compat-space",
        wrap && "compat-space--wrap",
        direction === "vertical" && "compat-space--vertical",
        className,
      )}
      style={{ gap, ...style }}
    >
      {children}
    </span>
  );
};

export const Row = ({
  children,
  gutter,
  className,
  style,
}: {
  children?: ReactNode;
  gutter?: number | [number, number];
  align?: string;
  className?: string;
  style?: CSSProperties;
}) => {
  const gap = Array.isArray(gutter) ? gutter[0] : gutter || 0;
  return (
    <div className={cx("compat-row", className)} style={{ gap, ...style }}>
      {children}
    </div>
  );
};

export const Col = ({
  children,
  span,
  className,
  style,
}: {
  children?: ReactNode;
  span?: number;
  xs?: number | Record<string, any>;
  sm?: number | Record<string, any>;
  md?: number | Record<string, any>;
  lg?: number | Record<string, any>;
  xl?: number | Record<string, any>;
  xxl?: number | Record<string, any>;
  className?: string;
  style?: CSSProperties;
}) => (
  <div
    className={cx("compat-col", className)}
    style={{ flex: span ? `0 0 ${(span / 24) * 100}%` : "1 1 0", ...style }}
  >
    {children}
  </div>
);

export interface TableColumnType<T = any> {
  title?: ReactNode;
  dataIndex?: keyof T | string;
  key?: Key;
  width?: number | string;
  render?: (value: any, record: T, index: number) => ReactNode;
  sorter?: boolean | ((a: any, b: any) => number);
  [key: string]: any;
}

export interface TableProps<T = any> {
  columns?: ColumnsType<any>;
  dataSource?: any[];
  rowKey?: keyof T | ((record: T) => Key) | string;
  loading?: boolean;
  pagination?: false | CompatTablePagination;
  onChange?: (pagination: any, filters?: any, sorter?: any, extra?: any) => void;
  rowClassName?: (record: any, index: number) => string;
  onRow?: (record: any, index: number) => HTMLAttributes<HTMLTableRowElement>;
  className?: string;
  size?: string;
  scroll?: { x?: number | string; y?: number | string };
  locale?: any;
  bordered?: boolean;
  [key: string]: any;
}

export type ColumnsType<T = any> = TableColumnType<T>[];

interface CompatTablePagination {
  current?: any;
  pageSize?: any;
  total?: any;
  showSizeChanger?: boolean;
  showQuickJumper?: boolean;
  showTotal?: (total: any, range: any) => ReactNode;
  onChange?: (page: any, pageSize: any) => void;
  onShowSizeChange?: (page: any, pageSize: any) => void;
  [key: string]: any;
}

export const Table = <T = any>({
  columns = [],
  dataSource = [],
  rowKey = "id",
  loading,
  pagination,
  onChange,
  rowClassName,
  onRow,
  className,
  scroll,
  locale,
}: TableProps<T>) => {
  const getRowKey = (record: T, index: number) =>
    typeof rowKey === "function"
      ? rowKey(record)
      : ((record as any)?.[rowKey] ?? index);
  const current = pagination && pagination.current ? pagination.current : 1;
  const pageSize = pagination && pagination.pageSize ? pagination.pageSize : 10;
  const total = pagination && pagination.total ? pagination.total : dataSource.length;

  return (
    <div className={cx("compat-table", className)}>
      <div className="compat-table__scroll" style={{ minWidth: scroll?.x }}>
        <table>
          <thead>
            <tr>
              {columns.map((column, index) => (
                <th key={String(column.key || column.dataIndex || index)}>
                  {column.title}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={columns.length || 1}>
                  <div className="compat-empty" aria-busy="true" />
                </td>
              </tr>
            ) : dataSource.length === 0 ? (
              <tr>
                <td colSpan={columns.length || 1}>
                  <div className="compat-empty">{locale?.emptyText}</div>
                </td>
              </tr>
            ) : (
              dataSource.map((record, rowIndex) => (
                <tr
                  key={String(getRowKey(record, rowIndex))}
                  className={rowClassName?.(record, rowIndex)}
                  {...onRow?.(record, rowIndex)}
                >
                  {columns.map((column, columnIndex) => {
                    const value =
                      column.dataIndex == null
                        ? undefined
                        : getPathValue(record, column.dataIndex as string);
                    return (
                      <td
                        key={String(
                          column.key || column.dataIndex || columnIndex,
                        )}
                      >
                        {column.render
                          ? column.render(value, record, rowIndex)
                          : (value as ReactNode)}
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {pagination ? (
        <Pagination
          current={current}
          pageSize={pageSize}
          total={total}
          showSizeChanger={pagination.showSizeChanger}
          showQuickJumper={pagination.showQuickJumper}
          showTotal={pagination.showTotal}
          onChange={(page, nextPageSize) => {
            pagination.onChange?.(page, nextPageSize);
            onChange?.({ current: page, pageSize: nextPageSize });
          }}
        />
      ) : null}
    </div>
  );
};

export const Pagination = ({
  current = 1,
  pageSize = 10,
  total = 0,
  onChange,
  showTotal,
}: {
  current?: any;
  pageSize?: any;
  total?: any;
  showSizeChanger?: boolean;
  showQuickJumper?: boolean;
  showTotal?: (total: number, range: [number, number]) => ReactNode;
  onChange?: (page: any, pageSize: any) => void;
  onShowSizeChange?: (page: any, pageSize: any) => void;
}) => {
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const start = total === 0 ? 0 : (current - 1) * pageSize + 1;
  const end = Math.min(total, current * pageSize);
  return (
    <div className="compat-pagination">
      <span className="compat-pagination__total">
        {showTotal ? showTotal(total, [start, end]) : `${start}-${end} / ${total}`}
      </span>
      <Button
        disabled={current <= 1}
        onClick={() => onChange?.(current - 1, pageSize)}
      >
        ‹
      </Button>
      <span className="compat-pagination__page">{current}</span>
      <Button
        disabled={current >= pageCount}
        onClick={() => onChange?.(current + 1, pageSize)}
      >
        ›
      </Button>
    </div>
  );
};

export const Spin = ({
  spinning,
  children,
}: {
  spinning?: boolean;
  children?: ReactNode;
}) => (
  <div className="compat-spin">
    {children}
    {spinning ? <div className="compat-spin__overlay" aria-busy="true" /> : null}
  </div>
);

export const Alert = ({
  message,
  description,
  type = "info",
  className,
}: {
  message?: ReactNode;
  description?: ReactNode;
  type?: string;
  showIcon?: boolean;
  className?: string;
  [key: string]: any;
}) => (
  <div className={cx("compat-alert", `compat-alert--${type}`, className)}>
    <strong>{message}</strong>
    {description ? <span>{description}</span> : null}
  </div>
);

const ModalRoot = ({
  open,
  title,
  children,
  footer,
  onCancel,
  width,
  className,
  style,
}: {
  open?: boolean;
  title?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  onCancel?: () => void;
  width?: number | string;
  className?: string;
  style?: CSSProperties;
  [key: string]: any;
}) => {
  if (!open) return null;
  return (
    <div className="compat-modal">
      <button
        type="button"
        className="compat-modal__backdrop"
        onClick={onCancel}
        aria-label="Close"
      />
      <section
        className={cx("compat-modal__content", className)}
        style={{ width, ...style }}
      >
        {title ? <header className="compat-modal__header">{title}</header> : null}
        <div className="compat-modal__body">{children}</div>
        {footer !== null ? (
          <footer className="compat-modal__footer">{footer}</footer>
        ) : null}
      </section>
    </div>
  );
};

export const Modal = Object.assign(ModalRoot, {
  confirm: ({
    title,
    content,
    onOk,
  }: {
    title?: ReactNode;
    content?: ReactNode;
    onOk?: () => void | Promise<void>;
    [key: string]: any;
  }) => {
    const text = [title, content]
      .filter((item) => typeof item === "string")
      .join("\n");
    if (window.confirm(text)) void onOk?.();
  },
});

export const Drawer = ({
  open,
  title,
  children,
  extra,
  onClose,
  width = 640,
}: {
  open?: boolean;
  title?: ReactNode;
  children?: ReactNode;
  extra?: ReactNode;
  onClose?: () => void;
  width?: number | string;
  [key: string]: any;
}) => (
  <Modal
    open={open}
    title={
      <div className="compat-drawer__title">
        <span>{title}</span>
        <span>{extra}</span>
      </div>
    }
    onCancel={onClose}
    width={width}
    footer={null}
    className="compat-drawer"
  >
    {children}
  </Modal>
);

export const Tabs = Object.assign(
  ({
    activeKey,
    defaultActiveKey,
    items,
    children,
    onChange,
  }: {
    activeKey?: string;
    defaultActiveKey?: string;
    items?: Array<{ key: string; label?: ReactNode; children?: ReactNode }>;
    children?: ReactNode;
    onChange?: (key: string) => void;
    size?: string;
    tabBarStyle?: CSSProperties;
    type?: string;
  }) => {
    const childItems = useMemo(
      () =>
        items ||
        (Array.isArray(children) ? children : [children])
          .filter(isValidElement)
          .map((child: any) => {
            const elementKey =
              child.key === null || child.key === undefined
                ? undefined
                : String(child.key);

            return {
              key: child.props.tabKey || elementKey,
              label: child.props.tab,
              children: child.props.children,
            };
          }),
      [children, items],
    );
    const [innerKey, setInnerKey] = useState(
      activeKey || defaultActiveKey || childItems[0]?.key,
    );
    const selectedKey = activeKey || innerKey;
    const selected = childItems.find((item) => item.key === selectedKey);
    return (
      <div className="compat-tabs">
        <div className="compat-tabs__list">
          {childItems.map((item) => (
            <button
              type="button"
              key={item.key}
              className={cx(
                "compat-tabs__tab",
                item.key === selectedKey && "compat-tabs__tab--active",
              )}
              onClick={() => {
                setInnerKey(item.key);
                onChange?.(item.key);
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="compat-tabs__panel">{selected?.children}</div>
      </div>
    );
  },
  {
    TabPane: ({
      children,
    }: {
      tab?: ReactNode;
      tabKey?: string;
      children?: ReactNode;
    }) => <>{children}</>,
  },
);

export interface TabsProps {
  items?: Array<{ key: string; label?: ReactNode; children?: ReactNode }>;
}

export const Tag = ({
  children,
  color,
  className,
  style,
  onClick,
}: {
  children?: ReactNode;
  color?: string;
  className?: string;
  style?: CSSProperties;
  onClick?: (event: any) => void;
}) => (
  <span
    className={cx("compat-tag", color && "compat-tag--color", className)}
    style={style}
    onClick={onClick}
  >
    {children}
  </span>
);

export const Empty = Object.assign(
  ({ description }: { description?: ReactNode; image?: ReactNode }) => (
    <div className="compat-empty">{description}</div>
  ),
  { PRESENTED_IMAGE_SIMPLE: null },
);

export const Card = Object.assign(
  ({
    children,
    cover,
    title,
    onClick,
    className,
    style,
  }: {
    children?: ReactNode;
    cover?: ReactNode;
    onClick?: () => void;
    className?: string;
    style?: CSSProperties;
    hoverable?: boolean;
    size?: string;
    styles?: any;
    title?: ReactNode;
    headStyle?: CSSProperties;
    [key: string]: any;
  }) => (
    <div className={cx("compat-card", className)} style={style} onClick={onClick}>
      {title ? <div className="compat-card__header">{title}</div> : null}
      {cover ? <div className="compat-card__cover">{cover}</div> : null}
      <div className="compat-card__body">{children}</div>
    </div>
  ),
  {
    Meta: ({ title, description }: { title?: ReactNode; description?: ReactNode }) => (
      <div className="compat-card-meta">
        <div className="compat-card-meta__title">{title}</div>
        <div className="compat-card-meta__description">{description}</div>
      </div>
    ),
  },
);

const ImageBase = ({
  src,
  alt,
  style,
  width,
  height,
  fallback,
}: {
  src?: string;
  alt?: string;
  style?: CSSProperties;
  preview?: boolean | Record<string, any>;
  width?: number | string;
  height?: number | string;
  fallback?: string;
  [key: string]: any;
}) => (
  <img
    src={src || fallback}
    alt={alt || ""}
    style={{ width, height, ...style }}
  />
);

export const Image = Object.assign(ImageBase, {
  PreviewGroup: ({ children }: { children?: ReactNode; items?: any[] }) => (
    <>{children}</>
  ),
});

export const Dropdown = ({
  children,
  popupRender,
  menu,
  open,
  onOpenChange,
}: {
  children?: ReactNode;
  popupRender?: () => ReactNode;
  menu?: { items?: MenuProps["items"] };
  trigger?: string[];
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  placement?: string;
  destroyOnHidden?: boolean;
}) => {
  const [innerOpen, setInnerOpen] = useState(false);
  const visible = open ?? innerOpen;
  const setVisible = (next: boolean) => {
    setInnerOpen(next);
    onOpenChange?.(next);
  };
  const content =
    popupRender?.() ||
    (menu?.items ? (
      <div className="compat-dropdown__menu">
        {menu.items.map((item: any) => (
          <button
            type="button"
            key={item.key}
            className="compat-dropdown__item"
            onClick={item.onClick}
          >
            {item.label}
          </button>
        ))}
      </div>
    ) : null);
  return (
    <span className="compat-dropdown">
      <span
        onClick={() => setVisible(!visible)}
        onContextMenu={(event) => {
          event.preventDefault();
          setVisible(true);
        }}
      >
        {children}
      </span>
      {visible ? <span className="compat-dropdown__content">{content}</span> : null}
    </span>
  );
};

export interface MenuProps {
  items?: Array<{
    key: string;
    label: ReactNode;
    icon?: ReactNode;
    danger?: boolean;
    onClick?: () => void;
    [key: string]: any;
  }>;
}

export const Checkbox = ({
  checked,
  onChange,
  onClick,
  indeterminate,
}: {
  checked?: boolean;
  onChange?: (event: any) => void;
  onClick?: (event: any) => void;
  indeterminate?: boolean;
  [key: string]: any;
}) => (
  <input
    type="checkbox"
    checked={checked}
    data-indeterminate={indeterminate ? "true" : undefined}
    onClick={onClick}
    onChange={onChange}
  />
);

export const Tooltip = ({
  children,
}: {
  title?: ReactNode;
  children?: ReactNode;
}) => <>{children}</>;

export const Popconfirm = ({
  children,
  title,
  onConfirm,
}: {
  children?: ReactNode;
  title?: ReactNode;
  onConfirm?: () => void;
  [key: string]: any;
}) => (
  <span
    onClick={(event) => {
      event.preventDefault();
      if (window.confirm(typeof title === "string" ? title : "")) {
        onConfirm?.();
      }
    }}
  >
    {children}
  </span>
);

export const Divider = ({
  className,
}: {
  className?: string;
  [key: string]: any;
}) => <hr className={cx("compat-divider", className)} />;

const DescriptionsItem = ({
  label,
  children,
}: {
  label?: ReactNode;
  children?: ReactNode;
  span?: number;
}) => (
  <div className="compat-descriptions__item">
    <dt>{label}</dt>
    <dd>{children}</dd>
  </div>
);

export const Descriptions = Object.assign(
  ({
    children,
  }: {
    children?: ReactNode;
    column?: any;
    bordered?: boolean;
    size?: string;
    [key: string]: any;
  }) => (
    <dl className="compat-descriptions">{children}</dl>
  ),
  { Item: DescriptionsItem },
);

export const Progress = ({ percent = 0 }: { percent?: number; [key: string]: any }) => (
  <div className="compat-progress">
    <span style={{ width: `${Math.max(0, Math.min(100, percent))}%` }} />
  </div>
);

const TimelineItem = ({ children }: { children?: ReactNode; color?: string }) => (
  <li>{children}</li>
);

export const Timeline = Object.assign(
  ({
    children,
    items,
  }: {
    children?: ReactNode;
    items?: Array<{ children?: ReactNode; label?: ReactNode; key?: string }>;
  }) => (
    <ol className="compat-timeline">
      {items
        ? items.map((item, index) => (
            <li key={item.key || index}>{item.children || item.label}</li>
          ))
        : children}
    </ol>
  ),
  { Item: TimelineItem },
);

const Text = ({
  children,
  type,
  style,
  className,
}: {
  children?: ReactNode;
  type?: "secondary";
  style?: CSSProperties;
  className?: string;
  strong?: boolean;
  code?: boolean;
  [key: string]: any;
}) => (
  <span
    className={cx("compat-typography-text", type === "secondary" && "theme-secondary", className)}
    style={style}
  >
    {children}
  </span>
);

const Title = ({
  children,
  style,
  className,
}: {
  children?: ReactNode;
  level?: number;
  style?: CSSProperties;
  className?: string;
  [key: string]: any;
}) => (
  <h3 className={cx("compat-typography-title", className)} style={style}>
    {children}
  </h3>
);

const Paragraph = ({
  children,
  style,
  className,
}: {
  children?: ReactNode;
  style?: CSSProperties;
  className?: string;
  [key: string]: any;
}) => (
  <p className={className} style={style}>
    {children}
  </p>
);

export const Typography = { Text, Title, Paragraph };

export const Badge = ({
  status,
  text,
}: {
  status?: string;
  text?: ReactNode;
}) => (
  <span className={cx("compat-badge", status && `compat-badge--${status}`)}>
    {text}
  </span>
);

export const Upload = Object.assign(
  ({
    children,
    beforeUpload,
    onChange,
  }: {
    children?: ReactNode;
    beforeUpload?: (file: File) => boolean | string;
    onChange?: (info: { fileList: UploadFile[] }) => void;
    fileList?: UploadFile[];
    listType?: string;
    maxCount?: number;
    accept?: string;
    multiple?: boolean;
    onRemove?: (file: UploadFile) => void;
    [key: string]: any;
  }) => (
    <label className="compat-upload">
      <input
        type="file"
        hidden
        onChange={(event) => {
          const files = Array.from(event.target.files || []);
          const accepted = files.filter((file) => beforeUpload?.(file) !== Upload.LIST_IGNORE);
          onChange?.({
            fileList: accepted.map((file, index) => ({
              uid: `${file.name}-${index}`,
              name: file.name,
              status: "done",
              originFileObj: file,
            })),
          });
        }}
      />
      {children}
    </label>
  ),
  { LIST_IGNORE: "__LIST_IGNORE__" },
);

export interface UploadFile {
  uid: string;
  name: string;
  status?: string;
  url?: string;
  thumbUrl?: string;
  originFileObj?: File;
}

export interface UploadProps {
  beforeUpload?: (file: any) => boolean | string;
}

const RadioBase = ({
  checked,
  onChange,
  children,
  value,
}: {
  checked?: boolean;
  onChange?: (event: any) => void;
  children?: ReactNode;
  value?: any;
  [key: string]: any;
}) => (
  <label className="compat-radio">
    <input
      type="radio"
      checked={checked}
      onChange={() => onChange?.({ target: { value, checked: true } })}
    />
    <span>{children}</span>
  </label>
);

export const Radio = Object.assign(RadioBase, {
  Group: ({
    value,
    onChange,
    children,
  }: {
    value?: any;
    onChange?: (event: any) => void;
    children?: ReactNode;
    [key: string]: any;
  }) => (
    <div className="compat-radio-group">
      {(Array.isArray(children) ? children : [children]).map(
        (child: any, index) => {
          if (!isValidElement(child)) return child;
          const radioChild = child as ReactElement<any>;
          return cloneElement(radioChild, {
            key: radioChild.key || index,
            checked: radioChild.props.value === value,
            onChange,
          });
        },
      )}
    </div>
  ),
});

export const message = {
  success: (content: ReactNode) => uiToast.success(String(content)),
  error: (content: ReactNode) => uiToast.error(String(content)),
  warning: (content: ReactNode) => uiToast.warning(String(content)),
  info: (content: ReactNode) => uiToast.info(String(content)),
};

export const App = Object.assign(
  ({ children }: { children?: ReactNode }) => <>{children}</>,
  {
    useApp: () => ({
      message,
      modal: Modal,
      notification: message,
    }),
  },
);
