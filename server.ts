import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";

// Define TypeScript interfaces for backend store
interface User {
  id: string;
  email: string;
  name: string;
  avatarColor: string; // Tailwind hex or class name
}

interface Comment {
  id: string;
  userId: string;
  userName: string;
  content: string;
  createdAt: string;
}

interface Subtask {
  id: string;
  title: string;
  completed: boolean;
}

interface Task {
  id: string;
  title: string;
  description: string;
  status: "todo" | "in_progress" | "in_review" | "done";
  priority: "low" | "medium" | "high" | "urgent";
  category: "Engineering" | "Design" | "Marketing" | "DevOps" | "QA" | "General";
  dueDate: string; // ISO date YYYY-MM-DD
  creatorId: string;
  assigneeId: string | null;
  createdAt: string;
  subtasks: Subtask[];
  comments: Comment[];
}

interface ActivityLog {
  id: string;
  userName: string;
  action: string;
  taskTitle: string;
  timestamp: string;
}

// In-Memory Database State
const users: User[] = [
  { id: "u-1", email: "user@example.com", name: "Alex Rover", avatarColor: "bg-indigo-500" },
  { id: "u-2", email: "alice@example.com", name: "Alice Vance", avatarColor: "bg-emerald-500" },
  { id: "u-3", email: "bob@example.com", name: "Bob Miller", avatarColor: "bg-amber-500" },
  { id: "u-4", email: "carol@example.com", name: "Carol Smith", avatarColor: "bg-rose-500" }
];

const tasks: Task[] = [
  {
    id: "task-1",
    title: "Design core system guidelines",
    description: "Establish responsive design patterns, layout grids, global spacing rules, and standard typography choices using Tailwind CSS.",
    status: "done",
    priority: "high",
    category: "Design",
    dueDate: "2026-05-20", // Overdue or past
    creatorId: "u-2",
    assigneeId: "u-1",
    createdAt: "2026-05-18T10:00:00Z",
    subtasks: [
      { id: "sub-1", title: "Review typography pairings", completed: true },
      { id: "sub-2", title: "Export component tokens", completed: true }
    ],
    comments: [
      { id: "c-1", userId: "u-2", userName: "Alice Vance", content: "Great guidelines! Standardized with Inter which works wonderfully.", createdAt: "2026-05-19T09:12:00Z" }
    ]
  },
  {
    id: "task-2",
    title: "Implement API router & controllers",
    description: "Write express endpoints to handle secure user authentication, demo account logins, full CRUD for tasks, subtask status flipping, and dashboard stats query.",
    status: "in_progress",
    priority: "urgent",
    category: "Engineering",
    dueDate: "2026-05-25", // Due tomorrow
    creatorId: "u-1",
    assigneeId: "u-1",
    createdAt: "2026-05-22T14:45:00Z",
    subtasks: [
      { id: "sub-3", title: "Setup auth middlewares", completed: true },
      { id: "sub-4", title: "Implement stats aggregation endpoint", completed: false }
    ],
    comments: [
      { id: "c-2", userId: "u-3", userName: "Bob Miller", content: "Make sure client request payloads are fully validated.", createdAt: "2026-05-23T11:20:00Z" }
    ]
  },
  {
    id: "task-3",
    title: "Conduct QA & end-to-end responsiveness check",
    description: "Perform thorough device emulation on mobile screens to assert target heights (>44px), spacing fluidities, and dynamic analytics layouts.",
    status: "todo",
    priority: "medium",
    category: "QA",
    dueDate: "2026-05-28",
    creatorId: "u-4",
    assigneeId: "u-4",
    createdAt: "2026-05-23T16:00:00Z",
    subtasks: [
      { id: "sub-5", title: "Test iPhone 14 Pro aspect-ratio heights", completed: false },
      { id: "sub-6", title: "Verify touch target dimensions", completed: false }
    ],
    comments: []
  },
  {
    id: "task-4",
    title: "Streamline container ingress configurations",
    description: "Verify routing binds strictly on host 0.0.0.0 and port 3000 to enable fluid public testing under Cloud Run sandbox layers.",
    status: "in_review",
    priority: "high",
    category: "DevOps",
    dueDate: "2026-05-24", // Due today
    creatorId: "u-3",
    assigneeId: "u-3",
    createdAt: "2026-05-21T08:00:00Z",
    subtasks: [
      { id: "sub-7", title: "Validate PORT config parameters", completed: true }
    ],
    comments: []
  },
  {
    id: "task-5",
    title: "Draft launch marketing materials",
    description: "Write social promotion copies, changelog highlights, and user guides targeting startup team productiveness boosts.",
    status: "todo",
    priority: "low",
    category: "Marketing",
    dueDate: "2026-06-02",
    creatorId: "u-1",
    assigneeId: "u-2",
    createdAt: "2026-05-24T09:00:00Z",
    subtasks: [
      { id: "sub-8", title: "Review SEO meta tag requirements", completed: false }
    ],
    comments: []
  }
];

const activityLogs: ActivityLog[] = [
  { id: "log-1", userName: "Alice Vance", action: "created task", taskTitle: "Design core system guidelines", timestamp: "2026-05-18T10:00:00Z" },
  { id: "log-2", userName: "Alice Vance", action: "assigned task to", taskTitle: "Design core system guidelines", timestamp: "2026-05-18T10:05:00Z" },
  { id: "log-3", userName: "Alex Rover", action: "completed subtask on", taskTitle: "Design core system guidelines", timestamp: "2026-05-19T08:30:00Z" },
  { id: "log-4", userName: "Alex Rover", action: "completed task", taskTitle: "Design core system guidelines", timestamp: "2026-05-20T17:00:00Z" },
  { id: "log-5", userName: "Bob Miller", action: "submitted review request for", taskTitle: "Streamline container ingress configurations", timestamp: "2026-05-24T07:15:00Z" }
];

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Middleware for parsing JSON requests
  app.use(express.json());

  // Log API Requests briefly
  app.use((req, res, next) => {
    console.log(`[API] ${req.method} ${req.url}`);
    next();
  });

  // --- API Routes ---

  // Auth: Email Login
  app.post("/api/auth/login", (req, res) => {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ error: "Email is required" });
    }
    const user = users.find(u => u.email.toLowerCase() === email.toLowerCase());
    if (user) {
      return res.json({ success: true, user });
    }
    return res.status(404).json({ error: "User not found with this email" });
  });

  // Auth: Instant Demo Account login
  app.post("/api/auth/demo", (req, res) => {
    const { userId } = req.body;
    const user = users.find(u => u.id === userId);
    if (user) {
      return res.json({ success: true, user });
    }
    // Fallback to first user
    return res.json({ success: true, user: users[0] });
  });

  // Auth: Register/Signup
  app.post("/api/auth/register", (req, res) => {
    const { name, email, avatarColor } = req.body;
    if (!name || !email) {
      return res.status(400).json({ error: "Name and Email are required fields" });
    }
    const exists = users.find(u => u.email.toLowerCase() === email.toLowerCase());
    if (exists) {
      return res.status(400).json({ error: "User already registered with this email" });
    }
    const newUser: User = {
      id: `u-${Date.now()}`,
      email: email.toLowerCase(),
      name,
      avatarColor: avatarColor || "bg-indigo-500"
    };
    users.push(newUser);
    return res.status(201).json({ success: true, user: newUser });
  });

  // Get Users
  app.get("/api/users", (req, res) => {
    res.json(users);
  });

  // Get Tasks
  app.get("/api/tasks", (req, res) => {
    res.json(tasks);
  });

  // Create Task
  app.post("/api/tasks", (req, res) => {
    const { title, description, status, priority, category, dueDate, creatorId, assigneeId, subtasks } = req.body;
    if (!title || !creatorId) {
      return res.status(400).json({ error: "Title and Creator are required" });
    }

    const creatorUser = users.find(u => u.id === creatorId);
    const creatorName = creatorUser ? creatorUser.name : "System User";

    const newTask: Task = {
      id: `task-${Date.now()}`,
      title,
      description: description || "",
      status: status || "todo",
      priority: priority || "medium",
      category: category || "General",
      dueDate: dueDate || new Date().toISOString().split("T")[0],
      creatorId,
      assigneeId: assigneeId || null,
      createdAt: new Date().toISOString(),
      subtasks: subtasks || [],
      comments: []
    };

    tasks.push(newTask);

    // Activity logging
    activityLogs.unshift({
      id: `log-${Date.now()}`,
      userName: creatorName,
      action: "created task",
      taskTitle: title,
      timestamp: new Date().toISOString()
    });

    res.status(201).json(newTask);
  });

  // Update Task (CRUD & Drag-and-drop / Status change)
  app.put("/api/tasks/:id", (req, res) => {
    const { id } = req.params;
    const taskIndex = tasks.findIndex(t => t.id === id);
    if (taskIndex === -1) {
      return res.status(404).json({ error: "Task not found" });
    }

    const currentTask = tasks[taskIndex];
    const { title, description, status, priority, category, dueDate, assigneeId, subtasks, commentUpdate, updatedBy } = req.body;

    const userUpdater = users.find(u => u.id === updatedBy);
    const updaterName = userUpdater ? userUpdater.name : "Someone";

    // Track state change for logging
    if (status && status !== currentTask.status) {
      activityLogs.unshift({
        id: `log-${Date.now()}`,
        userName: updaterName,
        action: `moved task to ${status.replace("_", " ")}`,
        taskTitle: title || currentTask.title,
        timestamp: new Date().toISOString()
      });
    }

    // Process comment additions if specified
    if (commentUpdate) {
      const newComment: Comment = {
        id: `c-${Date.now()}`,
        userId: commentUpdate.userId,
        userName: commentUpdate.userName,
        content: commentUpdate.content,
        createdAt: new Date().toISOString()
      };
      currentTask.comments.push(newComment);

      activityLogs.unshift({
        id: `log-${Date.now()}`,
        userName: commentUpdate.userName,
        action: `commented on`,
        taskTitle: currentTask.title,
        timestamp: new Date().toISOString()
      });
    }

    // Process generic fields
    if (title !== undefined) currentTask.title = title;
    if (description !== undefined) currentTask.description = description;
    if (status !== undefined) currentTask.status = status;
    if (priority !== undefined) currentTask.priority = priority;
    if (category !== undefined) currentTask.category = category;
    if (dueDate !== undefined) currentTask.dueDate = dueDate;
    if (assigneeId !== undefined) currentTask.assigneeId = assigneeId;
    if (subtasks !== undefined) currentTask.subtasks = subtasks;

    res.json(currentTask);
  });

  // Delete Task
  app.delete("/api/tasks/:id", (req, res) => {
    const { id } = req.params;
    const taskIndex = tasks.findIndex(t => t.id === id);
    if (taskIndex === -1) {
      return res.status(404).json({ error: "Task not found" });
    }

    const deletedTask = tasks[taskIndex];
    tasks.splice(taskIndex, 1);

    activityLogs.unshift({
      id: `log-${Date.now()}`,
      userName: "System",
      action: "removed task",
      taskTitle: deletedTask.title,
      timestamp: new Date().toISOString()
    });

    res.json({ success: true, message: "Task deleted successfully" });
  });

  // Get dashboard metrics and timeline aggregated counts
  app.get("/api/dashboard/stats", (req, res) => {
    const todayStr = new Date().toISOString().split("T")[0];

    // Total counts
    const totalTasks = tasks.length;
    const completedTasks = tasks.filter(t => t.status === "done").length;
    const inProgressTasks = tasks.filter(t => t.status === "in_progress").length;
    const testingTasks = tasks.filter(t => t.status === "in_review").length;
    const todoTasks = tasks.filter(t => t.status === "todo").length;

    // Overdue calculation (not completed, with dueDate < today)
    const overdueTasks = tasks.filter(t => t.status !== "done" && t.dueDate < todayStr).length;

    // Subtask statistics
    let totalSubtasks = 0;
    let completedSubtasks = 0;
    tasks.forEach(t => {
      totalSubtasks += t.subtasks.length;
      completedSubtasks += t.subtasks.filter(s => s.completed).length;
    });

    // Breakdown metrics
    const priorityBreakdown = {
      low: tasks.filter(t => t.priority === "low").length,
      medium: tasks.filter(t => t.priority === "medium").length,
      high: tasks.filter(t => t.priority === "high").length,
      urgent: tasks.filter(t => t.priority === "urgent").length,
    };

    const categoryBreakdown = {
      Engineering: tasks.filter(t => t.category === "Engineering").length,
      Design: tasks.filter(t => t.category === "Design").length,
      Marketing: tasks.filter(t => t.category === "Marketing").length,
      DevOps: tasks.filter(t => t.category === "DevOps").length,
      QA: tasks.filter(t => t.category === "QA").length,
      General: tasks.filter(t => t.category === "General" || !t.category).length,
    };

    // Build charts timeline projection (Tasks due over next 7 days starting from 2026-05-24)
    // We mock a nice date series for visual demonstration in Recharts
    const dateRange = ["2026-05-24", "2026-05-25", "2026-05-26", "2026-05-27", "2026-05-28", "2026-05-29", "2026-05-30"];
    const timelineData = dateRange.map(d => {
      const matched = tasks.filter(t => t.dueDate === d);
      return {
        date: d.split("-").slice(1).join("/"), // MM/DD formatting
        Tasks: matched.length,
        Completed: matched.filter(t => t.status === "done").length
      };
    });

    res.json({
      counters: {
        total: totalTasks,
        completed: completedTasks,
        inProgress: inProgressTasks,
        inReview: testingTasks,
        todo: todoTasks,
        overdue: overdueTasks,
        completionRate: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
        subtasksRate: totalSubtasks > 0 ? Math.round((completedSubtasks / totalSubtasks) * 100) : 0,
      },
      priority: [
        { name: "Low", value: priorityBreakdown.low, color: "#818cf8" },
        { name: "Medium", value: priorityBreakdown.medium, color: "#fbbf24" },
        { name: "High", value: priorityBreakdown.high, color: "#f97316" },
        { name: "Urgent", value: priorityBreakdown.urgent, color: "#ef4444" }
      ],
      categories: [
        { name: "Engineering", count: categoryBreakdown.Engineering },
        { name: "Design", count: categoryBreakdown.Design },
        { name: "Marketing", count: categoryBreakdown.Marketing },
        { name: "DevOps", count: categoryBreakdown.DevOps },
        { name: "QA", count: categoryBreakdown.QA },
        { name: "General", count: categoryBreakdown.General },
      ],
      timeline: timelineData,
      recentLogs: activityLogs.slice(0, 10) // top 10 logs
    });
  });

  // --- Vite & Production Server Static Ingress ---

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[SERVER] Full-Stack server booted on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start development server:", err);
});
