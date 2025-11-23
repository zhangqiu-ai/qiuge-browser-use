import { useState, useMemo, useEffect } from "react";
import {
  Table,
  Checkbox,
  Button,
  Space,
  Card,
  message,
  Divider,
  Row,
  Col,
} from "antd";
import { DownloadOutlined, EyeOutlined } from "@ant-design/icons";
import {
  useJobTasksStore,
  useMoldsStore,
  useProductsStore,
  useUsersStore,
} from "../../../../stores";
import { JobTask } from "../../../../api/slice/job-task/types";
import { rendererIpc } from "../../../../ipc";

// 定义可导出的列
const EXPORT_COLUMNS = [
  { key: "ID", label: "ID" },
  { key: "title", label: "标题" },
  { key: "task_content", label: "内容" },
  { key: "status", label: "状态" },
  { key: "priority", label: "优先级" },
  { key: "assigned_to", label: "指派给" },
  { key: "mold_name", label: "关联模具" },
  { key: "product_name", label: "关联产品" },
  { key: "accepted_at", label: "接受时间" },
  { key: "planned_completion_at", label: "计划完成" },
  { key: "required_completion_at", label: "要求完成" },
  { key: "actual_completion_at", label: "实际完成" },
  { key: "notes", label: "备注" },
  { key: "task_type", label: "任务类型" },
];

export const JobTaskExport = () => {
  const { JobTasks, jobTasksTree, isTreeView, statuses, priorities } =
    useJobTasksStore();
  const { molds } = useMoldsStore();
  const { products } = useProductsStore();
  const { users } = useUsersStore();

  const [selectedColumns, setSelectedColumns] = useState<string[]>(
    EXPORT_COLUMNS.map((c) => c.key),
  );
  const [previewData, setPreviewData] = useState<any[]>([]);

  // 展平任务树
  const flattenTasks = (tasks: JobTask[]): JobTask[] => {
    let flat: JobTask[] = [];
    tasks.forEach((t) => {
      flat.push(t);
      if (t.sub_tasks && t.sub_tasks.length > 0) {
        flat = flat.concat(flattenTasks(t.sub_tasks));
      }
    });
    return flat;
  };

  // 准备数据
  const prepareData = useMemo(() => {
    let tasksToProcess: JobTask[] = [];
    if (isTreeView) {
      tasksToProcess = flattenTasks(jobTasksTree);
    } else {
      tasksToProcess = JobTasks;
    }

    // 如果数据量太大，仅预览前 50 条
    const tasksForPreview = tasksToProcess.slice(0, 50);

    return { allTasks: tasksToProcess, previewTasks: tasksForPreview };
  }, [isTreeView, jobTasksTree, JobTasks]);

  // 格式化数据函数
  const formatTaskData = (task: JobTask) => {
    const statusLabel = statuses[task.status] || task.status;
    const priorityLabel = priorities[task.priority] || task.priority;
    const userLabel =
      users.find((u) => u.id === task.assigned_to_id)?.username || "";
    const moldName = molds.find((m) => m.id === task.mold_id)?.mold_name || "";
    const productName =
      products.find((p) => p.id === task.product_id)?.product_name || "";

    const row: any = {};
    if (selectedColumns.includes("ID")) row["ID"] = task.id;
    if (selectedColumns.includes("title")) row["标题"] = task.title;
    if (selectedColumns.includes("task_content"))
      row["内容"] = task.task_content;
    if (selectedColumns.includes("status")) row["状态"] = statusLabel;
    if (selectedColumns.includes("priority")) row["优先级"] = priorityLabel;
    if (selectedColumns.includes("assigned_to")) row["指派给"] = userLabel;
    if (selectedColumns.includes("mold_name")) row["关联模具"] = moldName;
    if (selectedColumns.includes("product_name")) row["关联产品"] = productName;
    if (selectedColumns.includes("accepted_at"))
      row["接受时间"] = task.accepted_at
        ? new Date(task.accepted_at).toLocaleString()
        : "";
    if (selectedColumns.includes("planned_completion_at"))
      row["计划完成"] = task.planned_completion_at
        ? new Date(task.planned_completion_at).toLocaleString()
        : "";
    if (selectedColumns.includes("required_completion_at"))
      row["要求完成"] = task.required_completion_at
        ? new Date(task.required_completion_at).toLocaleString()
        : "";
    if (selectedColumns.includes("actual_completion_at"))
      row["实际完成"] = task.actual_completion_at
        ? new Date(task.actual_completion_at).toLocaleString()
        : "";
    if (selectedColumns.includes("notes")) row["备注"] = task.notes || "";
    if (selectedColumns.includes("task_type"))
      row["任务类型"] = task.task_type || "other";

    return row;
  };

  // 更新预览数据
  useEffect(() => {
    const formatted = prepareData.previewTasks.map(formatTaskData);
    setPreviewData(formatted);
  }, [
    prepareData.previewTasks,
    selectedColumns,
    statuses,
    priorities,
    users,
    molds,
    products,
  ]);

  const handleColumnToggle = (checkedValues: any[]) => {
    setSelectedColumns(checkedValues);
  };

  const handleExport = async () => {
    try {
      if (selectedColumns.length === 0) {
        message.warning("请至少选择一列进行导出");
        return;
      }

      const formattedData = prepareData.allTasks.map(formatTaskData);

      if (formattedData.length === 0) {
        message.warning("没有可导出的数据");
        return;
      }

      const result = await rendererIpc.exportExcel(
        formattedData,
        "job_tasks.xlsx",
      );
      if (result.success) {
        message.success(`导出成功: ${result.filePath}`);
      } else {
        if (result.message !== "User cancelled") {
          message.error(`导出失败: ${result.message}`);
        }
      }
    } catch (e) {
      console.error(e);
      message.error("导出出错");
    }
  };

  // 表格列定义
  const tableColumns = selectedColumns.map((key) => {
    const colDef = EXPORT_COLUMNS.find((c) => c.key === key);
    return {
      title: colDef?.label || key,
      dataIndex: colDef?.label || key,
      key: key,
      ellipsis: true,
    };
  });

  return (
    <div style={{ padding: "0 16px" }}>
      <Card title="导出选项" size="small" style={{ marginBottom: 16 }}>
        <Checkbox.Group
          value={selectedColumns}
          onChange={handleColumnToggle}
          style={{ width: "100%" }}
        >
          <Row gutter={[16, 16]}>
            {EXPORT_COLUMNS.map((col) => (
              <Col span={6} key={col.key}>
                <Checkbox value={col.key}>{col.label}</Checkbox>
              </Col>
            ))}
          </Row>
        </Checkbox.Group>
        <Divider style={{ margin: "12px 0" }} />
        <Space>
          <Button
            type="primary"
            icon={<DownloadOutlined />}
            onClick={handleExport}
          >
            导出 Excel ({prepareData.allTasks.length} 条记录)
          </Button>
          <Button
            onClick={() => setSelectedColumns(EXPORT_COLUMNS.map((c) => c.key))}
          >
            全选
          </Button>
          <Button onClick={() => setSelectedColumns([])}>清空</Button>
        </Space>
      </Card>

      <Card
        title={
          <Space>
            <EyeOutlined />
            <span>数据预览 (前 50 条)</span>
          </Space>
        }
        size="small"
      >
        <Table
          dataSource={previewData}
          columns={tableColumns}
          scroll={{ x: 1300, y: 300 }}
          pagination={false}
          rowKey="ID"
          size="small"
        />
      </Card>
    </div>
  );
};
