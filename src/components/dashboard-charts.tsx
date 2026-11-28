"use client";

import { useTheme } from "next-themes";
import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export function TrendChart({ data }: { data: { date: string; count: number }[] }) {
  const { resolvedTheme } = useTheme();
  const fill = resolvedTheme === "dark" ? "#2dd4bf" : "#0f766e";
  return (
    <div className="mt-4 h-48">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data}>
          <XAxis dataKey="date" hide />
          <YAxis allowDecimals={false} width={28} stroke={resolvedTheme === "dark" ? "#a8a29e" : "#57534e"} />
          <Tooltip />
          <Bar dataKey="count" name="تکمیل‌شده" fill={fill} radius={4} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

const lightColors = ["#a8a29e", "#0f766e", "#b45309", "#1d4ed8", "#78716c"];
const darkColors = ["#a8a29e", "#2dd4bf", "#fdba74", "#93c5fd", "#d6d3d1"];

export function StatusChart({ data }: { data: { name: string; count: number }[] }) {
  const { resolvedTheme } = useTheme();
  const colors = resolvedTheme === "dark" ? darkColors : lightColors;
  if (data.every((item) => item.count === 0)) {
    return <p className="mt-4 text-sm text-muted-foreground">هنوز کاری ثبت نشده است.</p>;
  }
  return (
    <div className="mt-4 h-48">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={data} dataKey="count" nameKey="name" innerRadius={42} outerRadius={70}>
            {data.map((item, index) => (
              <Cell key={item.name} fill={colors[index % colors.length]} />
            ))}
          </Pie>
          <Tooltip />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
