import { useEffect, useMemo, useRef, useState } from "react";
import {
  Upload,
  FileText,
  Eye,
  RefreshCw,
  Cloud,
  CheckCircle,
  Clock,
  AlertCircle,
  Search,
  X
} from "lucide-react";

import "./App.css";

const API = import.meta.env.VITE_API_URL;

function App() {
  const [files, setFiles] = useState([]);
  const [selectedFile, setSelectedFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("info");
  const [dragging, setDragging] = useState(false);
  const [query, setQuery] = useState("");

  const fileInputRef = useRef(null);

  const showMessage = (text, type = "info") => {
    setMessage(text);
    setMessageType(type);
  };

  // Fetch files from S3 through Node.js
  const fetchFiles = async ({ silent = false } = {}) => {
    try {
      if (!silent) setLoading(true);

      const response = await fetch(`${API}/api/files`);

      if (!response.ok) {
        throw new Error("Unable to fetch files");
      }

      const data = await response.json();

      setFiles(data);
    } catch (error) {
      if (!silent) showMessage(error.message, "error");
    } finally {
      if (!silent) setLoading(false);
    }
  };

  // Load files when application starts
  useEffect(() => {
    fetchFiles();
  }, []);

  // While any file is still replicating, re-check quietly every 5 seconds
  const hasPending = files.some((f) => f.replicationStatus === "PENDING");

  useEffect(() => {
    if (!hasPending) return;
    const timer = setInterval(() => fetchFiles({ silent: true }), 5000);
    return () => clearInterval(timer);
  }, [hasPending]);

  // Upload selected file
  const handleUpload = async () => {
    if (!selectedFile) {
      showMessage("Choose a file to upload first.", "error");
      return;
    }

    try {
      setUploading(true);
      setMessage("");

      const formData = new FormData();

      formData.append("file", selectedFile);

      const response = await fetch(`${API}/api/files/upload`, {
        method: "POST",
        body: formData
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message);
      }

      showMessage("File uploaded. Replication to US East has started.", "success");

      setSelectedFile(null);

      if (fileInputRef.current) fileInputRef.current.value = "";

      await fetchFiles();
    } catch (error) {
      showMessage(error.message, "error");
    } finally {
      setUploading(false);
    }
  };

  // Open file using a temporary URL
  const handleView = async (key) => {
    try {
      const response = await fetch(
        `${API}/api/files/view?key=${encodeURIComponent(key)}`
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message);
      }

      window.open(result.url, "_blank", "noopener,noreferrer");
    } catch (error) {
      showMessage(error.message, "error");
    }
  };

  // Drag and drop
  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) setSelectedFile(dropped);
  };

  // Display replication status
  const getStatus = (status) => {
    if (status === "COMPLETED") {
      return (
        <span className="status completed">
          <CheckCircle size={15} /> Replicated
        </span>
      );
    }

    if (status === "PENDING") {
      return (
        <span className="status pending">
          <span className="live-dot" /> Replicating
        </span>
      );
    }

    if (status === "FAILED") {
      return (
        <span className="status failed">
          <AlertCircle size={15} /> Failed
        </span>
      );
    }

    return (
      <span className="status unknown">
        <Clock size={15} /> Checking
      </span>
    );
  };

  const formatSize = (bytes) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(2)} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const counts = useMemo(
    () => ({
      replicated: files.filter((f) => f.replicationStatus === "COMPLETED").length,
      pending: files.filter((f) => f.replicationStatus === "PENDING").length,
      failed: files.filter((f) => f.replicationStatus === "FAILED").length
    }),
    [files]
  );

  const visibleFiles = files.filter((f) =>
    f.key.toLowerCase().includes(query.trim().toLowerCase())
  );

  return (
    <div className="app">
      <header className="header">
        <div className="header-inner">
          <div className="brand">
            <span className="crest">
              <Cloud size={20} />
            </span>
            <div className="brand-text">
              <span className="brand-name">CloudVault</span>
              <span className="brand-sub">Private document archive</span>
            </div>
          </div>

          <div className="regions" aria-label="Replication from Mumbai to US East">
            <span className="region">
              <small>Source</small>
              Mumbai
            </span>
            <span className="region-link" aria-hidden="true" />
            <span className="region">
              <small>Destination</small>
              US East
            </span>
          </div>
        </div>
      </header>

      <main className="container">
        <section className="page-head">
          <div>
            <h1>Document vault</h1>
            <p>
              Every document is kept in Mumbai and copied to US East
              automatically, so a second copy is always held in safekeeping.
            </p>
          </div>

          <button
            className="btn btn-secondary"
            onClick={() => fetchFiles()}
            disabled={loading}
          >
            <RefreshCw size={15} className={loading ? "spin" : ""} />
            Refresh
          </button>
        </section>

        <div className="ornament" aria-hidden="true">
          <span />
        </div>

        <section className="summary" aria-label="Replication summary">
          <div className="summary-item">
            <span className="summary-value">{files.length}</span>
            <span className="summary-label">Total files</span>
          </div>
          <div className="summary-item">
            <span className="summary-value good">{counts.replicated}</span>
            <span className="summary-label">Replicated</span>
          </div>
          <div className="summary-item">
            <span className="summary-value warn">{counts.pending}</span>
            <span className="summary-label">Replicating</span>
          </div>
          <div className="summary-item">
            <span className="summary-value bad">{counts.failed}</span>
            <span className="summary-label">Failed</span>
          </div>
        </section>

        <section className="layout">
          {/* Upload */}
          <div className="card upload-card">
            <h2>Add a document</h2>
            <p className="muted">Stored in Amazon S3, Mumbai.</p>

            <label
              htmlFor="fileInput"
              className={`dropzone ${dragging ? "dragging" : ""} ${
                selectedFile ? "has-file" : ""
              }`}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
            >
              <Upload size={24} />

              {selectedFile ? (
                <>
                  <span className="drop-title">{selectedFile.name}</span>
                  <span className="drop-sub">
                    {formatSize(selectedFile.size)} · Click to choose another
                  </span>
                </>
              ) : (
                <>
                  <span className="drop-title">Drag a file here</span>
                  <span className="drop-sub">or click to browse</span>
                </>
              )}

              <input
                id="fileInput"
                ref={fileInputRef}
                type="file"
                onChange={(e) => setSelectedFile(e.target.files[0] || null)}
              />
            </label>

            <button
              className="btn btn-primary btn-block"
              onClick={handleUpload}
              disabled={uploading || !selectedFile}
            >
              <Upload size={16} />
              {uploading ? "Uploading..." : "Upload file"}
            </button>

            {message && (
              <div className={`message ${messageType}`} role="status">
                <span>{message}</span>
                <button
                  className="message-close"
                  onClick={() => setMessage("")}
                  aria-label="Dismiss message"
                >
                  <X size={15} />
                </button>
              </div>
            )}
          </div>

          {/* Files */}
          <div className="card files-card">
            <div className="files-top">
              <div>
                <h2>Stored files</h2>
                <p className="muted">
                  {files.length} {files.length === 1 ? "file" : "files"} in Mumbai
                </p>
              </div>

              {files.length > 0 && (
                <div className="search">
                  <Search size={15} />
                  <input
                    type="search"
                    placeholder="Search files"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    aria-label="Search files"
                  />
                </div>
              )}
            </div>

            {loading && files.length === 0 ? (
              <div className="skeletons" aria-label="Loading files">
                <span className="skeleton" />
                <span className="skeleton" />
                <span className="skeleton" />
              </div>
            ) : files.length === 0 ? (
              <div className="empty">
                <FileText size={30} />
                <strong>No files yet</strong>
                <p>Upload a file to see its replication status here.</p>
              </div>
            ) : visibleFiles.length === 0 ? (
              <div className="empty">
                <strong>No matches</strong>
                <p>No file name contains “{query}”.</p>
              </div>
            ) : (
              <div className="table-wrapper">
                <table>
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Size</th>
                      <th>Replication</th>
                      <th className="col-action">Action</th>
                    </tr>
                  </thead>

                  <tbody>
                    {visibleFiles.map((file) => (
                      <tr key={file.key}>
                        <td>
                          <div className="file-name">
                            <FileText size={17} />
                            <span>{file.key}</span>
                          </div>
                        </td>

                        <td className="nowrap">{formatSize(file.size)}</td>

                        <td>{getStatus(file.replicationStatus)}</td>

                        <td className="col-action">
                          <button
                            className="btn btn-secondary btn-small"
                            onClick={() => handleView(file.key)}
                          >
                            <Eye size={15} />
                            View
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>

        <footer>Powered by Amazon S3 Cross-Region Replication</footer>
      </main>
    </div>
  );
}

export default App;