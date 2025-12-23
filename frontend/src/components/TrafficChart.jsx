import React, { useEffect, useRef, useState } from 'react';
import { LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';

/**
 * TrafficChart visualises the number of vehicles over time.
 * It maintains a local state of the last N points and updates
 * whenever the parent component passes a new vehicles array.
 */
export default function TrafficChart({ vehicles }) {
  const [data, setData] = useState([]);
  const maxPoints = 20;
  const updateRef = useRef();
  updateRef.current = () => {
    const ts = new Date();
    setData((prev) => {
      const newData = [...prev, { time: ts.toLocaleTimeString(), count: vehicles.length }];
      return newData.slice(-maxPoints);
    });
  };
  useEffect(() => {
    updateRef.current();
  }, [vehicles]);
  return (
    <div style={{ marginTop: '0.5rem' }}>
      <h4 style={{ margin: '0 0 0.5rem 0' }}>Vehicles over Time</h4>
      <LineChart width={280} height={180} data={data}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="time" tick={{ fontSize: 10 }} />
        <YAxis dataKey="count" allowDecimals={false} />
        <Tooltip />
        <Line type="monotone" dataKey="count" stroke="#8884d8" strokeWidth={2} dot={false} />
      </LineChart>
    </div>
  );
}