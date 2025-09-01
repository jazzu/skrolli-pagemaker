// Main application code for Skrolli Page Maker
document.addEventListener('DOMContentLoaded', function() {
  // DOM elements
  const imageContainer = document.getElementById('image-container');
  const pageImage = document.getElementById('page-image');
  const dropzonePrompt = document.querySelector('.dropzone-prompt');
  const saveButton = document.getElementById('save-pdf');
  const pageEditor = document.getElementById('page-editor');
  const editableElements = document.querySelectorAll('.editable');
  const bodyLeftElement = document.getElementById('page-body-left');
  const bodyRightElement = document.getElementById('page-body-right');

  // Initialize drag and drop for image
  initDragAndDrop();

  // Initialize content editing
  initContentEditing();

  // Initialize PDF export
  initPDFExport();

  /**
   * Initialize drag and drop functionality for images
   */
  function initDragAndDrop() {
    // Prevent default behaviors for drag events
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
      imageContainer.addEventListener(eventName, preventDefaults, false);
    });

    // Highlight drop area when item is dragged over it
    ['dragenter', 'dragover'].forEach(eventName => {
      imageContainer.addEventListener(eventName, highlight, false);
    });

    ['dragleave', 'drop'].forEach(eventName => {
      imageContainer.addEventListener(eventName, unhighlight, false);
    });

    // Handle dropped files
    imageContainer.addEventListener('drop', handleDrop, false);

    // Handle click to upload
    imageContainer.addEventListener('click', () => {
      // Only trigger file input if the image isn't already set
      if (pageImage.style.display === 'none') {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'image/*';
        input.onchange = (e) => {
          if (e.target.files.length) {
            handleFile(e.target.files[0]);
          }
        };
        input.click();
      }
    });

    function preventDefaults(e) {
      e.preventDefault();
      e.stopPropagation();
    }

    function highlight() {
      imageContainer.classList.add('active');
    }

    function unhighlight() {
      imageContainer.classList.remove('active');
    }

    function handleDrop(e) {
      const dt = e.dataTransfer;
      const files = dt.files;

      if (files.length && files[0].type.match('image.*')) {
        handleFile(files[0]);
      }
    }

    function handleFile(file) {
      const reader = new FileReader();

      reader.onload = function(e) {
        // Create a new image to get the dimensions
        const img = new Image();
        img.onload = function() {
          // Set the image source
          pageImage.src = e.target.result;
          pageImage.style.display = 'block';

          // Hide the dropzone prompt
          dropzonePrompt.style.display = 'none';

          // Remove the border
          imageContainer.style.border = 'none';

          // Add image controls if not already present
          if (!document.getElementById('image-position-controls')) {
            addImageControls();
          }
        };
        img.src = e.target.result;
      };

      reader.readAsDataURL(file);
    }

    // Add controls for adjusting image position
    function addImageControls() {
      // Remove any existing controls
      const existingControls = document.getElementById('image-position-controls');
      if (existingControls) {
        existingControls.remove();
      }

      const controls = document.createElement('div');
      controls.id = 'image-position-controls';
      controls.className = 'image-controls';
      controls.innerHTML = `
        <button id="center-image">Center</button>
        <button id="focus-top">Top</button>
        <button id="focus-bottom">Bottom</button>
        <button id="focus-left">Left</button>
        <button id="focus-right">Right</button>
      `;

      // Add controls directly to the editor container (not inside the page)
      const editorContainer = document.querySelector('.editor-container');
      editorContainer.appendChild(controls);

      // Add event listeners to the controls
      document.getElementById('center-image').addEventListener('click', () => {
        pageImage.style.objectPosition = 'center';
      });

      document.getElementById('focus-top').addEventListener('click', () => {
        pageImage.style.objectPosition = 'center top';
      });

      document.getElementById('focus-bottom').addEventListener('click', () => {
        pageImage.style.objectPosition = 'center bottom';
      });

      document.getElementById('focus-left').addEventListener('click', () => {
        pageImage.style.objectPosition = 'left center';
      });

      document.getElementById('focus-right').addEventListener('click', () => {
        pageImage.style.objectPosition = 'right center';
      });
    }
  }

  /**
   * Initialize content editing functionality
   */
  function initContentEditing() {
    // Auto-focus on the title when the page loads
    setTimeout(() => {
      const titleElement = document.getElementById('page-title');
      if (titleElement.textContent.trim() === '') {
        titleElement.focus();
      }
    }, 500);

    // Add paste event listeners to remove formatting
    editableElements.forEach(element => {
      element.addEventListener('paste', function(e) {
        e.preventDefault();
        const text = e.clipboardData.getData('text/plain');
        document.execCommand('insertText', false, text);
      });
    });

    // Handle text overflow from left column to right column
    bodyLeftElement.addEventListener('input', handleTextOverflow);
    bodyRightElement.addEventListener('input', handleTextOverflow);

    // Run overflow check periodically (helps with copy-paste and other operations)
    setInterval(handleTextOverflow, 2000);

    function handleTextOverflow() {
      // Skip processing if there's no content to manage
      if (bodyLeftElement.innerText.trim() === '' && bodyRightElement.innerText.trim() === '') {
        return;
      }

      // Get heights
      const leftColumnHeight = bodyLeftElement.parentElement.offsetHeight;
      const ingressHeight = document.getElementById('page-ingress').offsetHeight;
      const maxBodyLeftHeight = leftColumnHeight - ingressHeight - 5; // 5mm margin

      // Current content - store the original content before manipulating it
      const originalLeftText = bodyLeftElement.innerText;
      const originalRightText = bodyRightElement.innerText;
      const fullText = originalLeftText + originalRightText;

      // If no content, exit early to prevent clearing
      if (fullText.trim() === '') {
        return;
      }

      let tempDiv;

      try {
        if (bodyLeftElement.scrollHeight > maxBodyLeftHeight) {
          // Text is overflowing, need to move some to right column
          // Create temporary clone to measure overflow
          tempDiv = document.createElement('div');
          tempDiv.style.cssText = `
            position: absolute;
            visibility: hidden;
            width: ${bodyLeftElement.offsetWidth}px;
            font-family: ${getComputedStyle(bodyLeftElement).fontFamily};
            font-size: ${getComputedStyle(bodyLeftElement).fontSize};
            line-height: ${getComputedStyle(bodyLeftElement).lineHeight};
          `;
          document.body.appendChild(tempDiv);

          // Binary search to find optimal split point
          let start = 0;
          let end = fullText.length;
          let lastGoodSplit = 0;

          while (start <= end) {
            const mid = Math.floor((start + end) / 2);
            tempDiv.innerText = fullText.substring(0, mid);

            if (tempDiv.offsetHeight <= maxBodyLeftHeight) {
              lastGoodSplit = mid;
              start = mid + 1;
            } else {
              end = mid - 1;
            }
          }

          // Find a good break point (end of word/sentence) near our calculated split
          let splitPoint = lastGoodSplit;
          // Try to find sentence end (period followed by space)
          const sentenceBreakMatch = fullText.substring(0, splitPoint + 20).match(/\.\s+[A-Z]/);
          if (sentenceBreakMatch && sentenceBreakMatch.index < splitPoint + 20 && sentenceBreakMatch.index > splitPoint - 30) {
            splitPoint = sentenceBreakMatch.index + 1;
          } else {
            // Otherwise find word boundary
            const spaceAfter = fullText.indexOf(' ', splitPoint);
            if (spaceAfter !== -1 && spaceAfter < splitPoint + 15) {
              splitPoint = spaceAfter;
            }
          }

          // Only update content if there's a meaningful change to prevent unnecessary reflows
          const newLeftText = fullText.substring(0, splitPoint).trim();
          const newRightText = fullText.substring(splitPoint).trim();

          if (newLeftText !== originalLeftText || newRightText !== originalRightText) {
            bodyLeftElement.innerText = newLeftText;
            bodyRightElement.innerText = newRightText;
          }
        } else if (bodyLeftElement.scrollHeight < maxBodyLeftHeight * 0.9 && bodyRightElement.innerText.trim() !== '') {
          // Left column has space, move some text back from right column
          tempDiv = document.createElement('div');
          tempDiv.style.cssText = `
            position: absolute;
            visibility: hidden;
            width: ${bodyLeftElement.offsetWidth}px;
            font-family: ${getComputedStyle(bodyLeftElement).fontFamily};
            font-size: ${getComputedStyle(bodyLeftElement).fontSize};
            line-height: ${getComputedStyle(bodyLeftElement).lineHeight};
          `;
          document.body.appendChild(tempDiv);

          // Similar approach as above but in reverse
          tempDiv.innerText = originalLeftText + ' ' + originalRightText.split(' ', 5).join(' ');

          if (tempDiv.offsetHeight <= maxBodyLeftHeight) {
            // Can move at least some text back
            const wordsToMove = Math.min(
              5,
              originalRightText.split(' ').length
            );

            if (wordsToMove > 0) {
              const rightWords = originalRightText.split(' ');
              const movingWords = rightWords.slice(0, wordsToMove).join(' ');
              const remainingWords = rightWords.slice(wordsToMove).join(' ');

              const newLeftText = (originalLeftText + ' ' + movingWords).trim();
              const newRightText = remainingWords.trim();

              // Only update if there's a change
              if (newLeftText !== originalLeftText || newRightText !== originalRightText) {
                bodyLeftElement.innerText = newLeftText;
                bodyRightElement.innerText = newRightText;
              }
            }
          }
        }
      } catch (error) {
        console.error('Error in handleTextOverflow:', error);
      } finally {
        // Always clean up the temporary div
        if (tempDiv && tempDiv.parentNode) {
          tempDiv.remove();
        }
      }
    }
  }

  /**
   * Initialize PDF export functionality
   */
  function initPDFExport() {
    saveButton.addEventListener('click', function() {
      // Temporarily hide UI elements that shouldn't be in the PDF
      const elementsToHide = document.querySelectorAll('.editable:empty');
      const placeholdersVisibility = [];

      elementsToHide.forEach(el => {
        placeholdersVisibility.push(el.style.visibility);
        el.style.visibility = 'hidden';
      });

      // Use html2canvas to capture the page
      import('html2canvas')
        .then(html2canvasModule => {
          const html2canvas = html2canvasModule.default;
          return html2canvas(pageEditor, {
            scale: 2, // Higher scale for better quality
            useCORS: true,
            logging: false,
            backgroundColor: '#ffffff'
          });
        })
        .then(canvas => {
          // Import jsPDF
          return import('jspdf').then(jsPDFModule => {
            // Fix: Correctly access the jsPDF constructor
            const jsPDF = jsPDFModule.default;
            const pdf = new jsPDF({
              orientation: 'portrait',
              unit: 'mm',
              format: 'a4'
            });

            // Add the image to the PDF
            const imgData = canvas.toDataURL('image/jpeg', 1.0);
            pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297);

            // Save the PDF
            pdf.save('magazine-page.pdf');

            // Restore visibility of elements
            elementsToHide.forEach((el, index) => {
              el.style.visibility = placeholdersVisibility[index];
            });
          });
        })
        .catch(error => {
          console.error('Error generating PDF:', error);
          alert('There was an error generating the PDF. Please try again.');

          // Restore visibility of elements
          elementsToHide.forEach((el, index) => {
            el.style.visibility = placeholdersVisibility[index];
          });
        });
    });
  }
});
